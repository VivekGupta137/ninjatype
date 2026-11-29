import type { Client } from "@libsql/client";
import type { Env } from "./env";
import { TEACHER_LIMITS, type TeacherBilling, type TeacherPlan } from "../../lib/teacher/types";
import type { TeacherCtx, TeacherRoute } from "./teacherRoutes";
import { dodo, createPortal, type DodoEvent } from "./dodo";

/** Teacher Premium via Dodo (monthly/yearly, no trial), webhook events and plan resolution. */
export const SCHOOL_STUDENT_LIMIT = 5000;

export interface TeacherPlanInfo { plan: TeacherPlan; studentLimit: number; billing: TeacherBilling | null }
type TeacherSubscriptionResult = "applied" | "duplicate" | "ignored" | "stale";

const emails = (list: string | undefined) => (list ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
const configured = (env: Env) => !!(env.DODO_PAYMENTS_API_KEY && env.DODO_PRODUCT_TEACHER_MONTHLY && env.DODO_PRODUCT_TEACHER_YEARLY);
const GRANT_BILLING: TeacherBilling = { status: "active", periodEnd: null, cancelAtPeriodEnd: false, source: "grant" };

/** Single source of truth for a teacher's plan: premium/school from teacher_subscription / grants, else free (limit 3). */
export async function teacherPlan(client: Client, env: Env, user: { id: string; email: string }, now = Date.now()): Promise<TeacherPlanInfo> {
    const email = user.email.toLowerCase();
    if (emails(env.TEACHER_SCHOOL_EMAILS).includes(email)) return { plan: "school", studentLimit: SCHOOL_STUDENT_LIMIT, billing: GRANT_BILLING };
    if (emails(env.TEACHER_GRANT_EMAILS).includes(email)) return { plan: "premium", studentLimit: TEACHER_LIMITS.premiumStudents, billing: GRANT_BILLING };
    const rs = await client.execute({ sql: `select plan, status, source, period_end, cancel_at_period_end from teacher_subscription where user_id = ?`, args: [user.id] });
    const row = rs.rows[0];
    const free = { plan: "free" as const, studentLimit: TEACHER_LIMITS.freeStudents };
    if (!row) return { ...free, billing: null };
    const end = row.period_end === null ? 0 : Number(row.period_end);
    const billing: TeacherBilling = { status: String(row.status), periodEnd: end ? new Date(end).toISOString() : null, cancelAtPeriodEnd: Number(row.cancel_at_period_end) === 1, source: row.source === "grant" ? "grant" : "dodo" };
    if (end <= now) return { ...free, billing };
    return row.plan === "school" ? { plan: "school", studentLimit: SCHOOL_STUDENT_LIMIT, billing } : { plan: "premium", studentLimit: TEACHER_LIMITS.premiumStudents, billing };
}

/** Applies a teacher `subscription.*` webhook event; null when the event is not a teacher subscription (metadata.kind !== "teacher"). */
export async function applyTeacherSubscriptionEvent(client: Client, webhookId: string, event: unknown, now = Date.now()): Promise<TeacherSubscriptionResult | null> {
    const ev = (event ?? {}) as DodoEvent;
    const data = ev.data;
    if (!data || data.metadata?.kind !== "teacher") return null;
    if (!ev.type?.startsWith("subscription.")) return "ignored";
    const subId = data.subscription_id;
    const userId = data.metadata.user_id;
    if (!userId || !subId || typeof userId !== "string") return "ignored";
    // A subscription id already bound to another account can never be re-pointed by metadata.
    const owner = await client.execute({ sql: `select user_id from teacher_subscription where provider_subscription_id = ?`, args: [subId] });
    if (owner.rows[0] && owner.rows[0].user_id !== userId) return "ignored";
    if (!webhookId) return "ignored";
    const seen = await client.execute({ sql: `insert into billing_event (id, type, received_at) values (?, ?, ?) on conflict (id) do nothing`, args: [webhookId, ev.type, now] });
    if (seen.rowsAffected === 0) return "duplicate";
    const at = Date.parse(ev.timestamp ?? "") || now;
    const existing = await client.execute({ sql: `select event_at from teacher_subscription where user_id = ?`, args: [userId] });
    if (existing.rows[0] && Number(existing.rows[0].event_at) > at) return "stale";

    // Same semantics as Pro: access runs to the end of the paid period; cancelled keeps it until then; failed, expired or on-hold lose it now.
    const status = data.status ?? ev.type.slice("subscription.".length);
    const periodEnd = Date.parse(data.next_billing_date ?? data.current_period_end ?? data.expires_at ?? "") || null;
    let end: number | null;
    if (status === "active" || status === "renewed" || status === "plan_changed" || status === "unpaused") end = periodEnd;
    else if (status === "cancelled") end = periodEnd && periodEnd > now ? periodEnd : now;
    else if (ev.type === "subscription.past_due") end = Date.parse(data.past_due_ends_at ?? "") || periodEnd;
    else end = now;
    const cancelling = status === "cancelled" ? !!end && end > now : (data as { cancel_at_next_billing_date?: boolean }).cancel_at_next_billing_date === true;
    const metaPlan = (data.metadata as { plan?: string }).plan;
    const plan = metaPlan === "monthly" || metaPlan === "yearly" || metaPlan === "school" ? metaPlan : null;
    const customerId = data.customer?.customer_id ?? data.customer_id ?? null;
    await client.execute({
        sql: `insert into teacher_subscription (user_id, provider_customer_id, provider_subscription_id, plan, status, source, period_end, cancel_at_period_end, event_at, updated_at) values (?, ?, ?, ?, ?, 'dodo', ?, ?, ?, ?)
              on conflict (user_id) do update set provider_customer_id = coalesce(excluded.provider_customer_id, provider_customer_id), provider_subscription_id = excluded.provider_subscription_id, plan = coalesce(?, plan), status = excluded.status, source = 'dodo', period_end = excluded.period_end, cancel_at_period_end = excluded.cancel_at_period_end, event_at = excluded.event_at, updated_at = excluded.updated_at`,
        args: [userId, customerId, subId, plan ?? "monthly", status, end, cancelling ? 1 : 0, at, now, plan],
    });
    return "applied";
}

/**
 * Pulls a subscription from Dodo and applies it when the customer returns from checkout (the webhook may be late or unreachable in dev).
 * Applies only when `metadata.user_id` is the signed-in user and `metadata.kind` is "teacher".
 */
export async function confirmTeacherSubscription(client: Client, env: Env, userId: string, subscriptionId: string): Promise<TeacherSubscriptionResult> {
    const sub = (await dodo(env, `/subscriptions/${encodeURIComponent(subscriptionId)}`)) as NonNullable<DodoEvent["data"]>;
    if (sub.metadata?.user_id !== userId || sub.metadata.kind !== "teacher") return "ignored";
    const event: DodoEvent = { type: "subscription.updated", timestamp: new Date().toISOString(), data: { ...sub, subscription_id: sub.subscription_id ?? subscriptionId } };
    return (await applyTeacherSubscriptionEvent(client, `confirm_${crypto.randomUUID()}`, event)) ?? "ignored";
}

const hasProfile = async (client: Client, userId: string) =>
    (await client.execute({ sql: `select 1 from teacher_profile where user_id = ?`, args: [userId] })).rows.length > 0;

async function handleCheckout(ctx: TeacherCtx): Promise<Response> {
    const { client, env, user, json, request } = ctx;
    if (!(await hasProfile(client, user.id))) return json({ error: "Become a teacher first", code: "not_teacher" }, 403);
    const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
    const plan = body?.plan;
    if (plan !== "monthly" && plan !== "yearly") return json({ error: "Unknown plan", code: "invalid" }, 400);
    if (!configured(env)) return json({ error: "Teacher billing is not available yet" }, 503);
    if ((await teacherPlan(client, env, user)).plan !== "free") return json({ error: "Already subscribed" }, 409);
    try {
        const session = await dodo(env, "/checkouts", {
            product_cart: [{ product_id: plan === "yearly" ? env.DODO_PRODUCT_TEACHER_YEARLY : env.DODO_PRODUCT_TEACHER_MONTHLY, quantity: 1 }],
            customer: { email: user.email, name: user.name || user.email },
            return_url: `${new URL(env.BETTER_AUTH_URL).origin}/teacher/settings/`,
            metadata: { user_id: user.id, kind: "teacher", plan },
        });
        if (typeof session.checkout_url !== "string") throw new Error("Dodo returned no checkout_url");
        return json({ url: session.checkout_url });
    } catch (e) {
        console.error("Teacher checkout failed", e);
        return json({ error: "Could not start checkout. Try again shortly." }, 502);
    }
}

async function handlePortal(ctx: TeacherCtx): Promise<Response> {
    const { client, env, user, json } = ctx;
    if (!(await hasProfile(client, user.id))) return json({ error: "Become a teacher first", code: "not_teacher" }, 403);
    if (!configured(env)) return json({ error: "Teacher billing is not available yet" }, 503);
    const rs = await client.execute({ sql: `select provider_customer_id from teacher_subscription where user_id = ? and source = 'dodo'`, args: [user.id] });
    const customerId = rs.rows[0]?.provider_customer_id as string | undefined;
    if (!customerId) return json({ error: "No subscription to manage", code: "not_found" }, 404);
    try { return json({ url: await createPortal(env, customerId, `${new URL(env.BETTER_AUTH_URL).origin}/teacher/settings/`) }); }
    catch (e) { console.error("Teacher portal failed", e); return json({ error: "Could not open the billing portal. Try again shortly." }, 502); }
}

async function handleConfirm(ctx: TeacherCtx): Promise<Response> {
    const { client, env, user, json, request } = ctx;
    if (!(await hasProfile(client, user.id))) return json({ error: "Become a teacher first", code: "not_teacher" }, 403);
    if (!configured(env)) return json({ error: "Teacher billing is not available yet" }, 503);
    const body = (await request.json().catch(() => null)) as { subscriptionId?: unknown } | null;
    const id = body?.subscriptionId;
    if (typeof id !== "string" || !/^sub_\w+$/.test(id)) return json({ error: "Unknown subscription", code: "invalid" }, 400);
    try { return json({ result: await confirmTeacherSubscription(client, env, user.id, id) }); }
    catch (e) { console.error("Teacher confirm failed", e); return json({ error: "Could not confirm the subscription. Try again shortly." }, 502); }
}

export const teacherBillingRoute: TeacherRoute = async ctx => {
    if (ctx.request.method !== "POST") return null;
    switch (ctx.pathname.replace(/(.)\/$/, "$1")) {
        case "/api/teacher/checkout": return handleCheckout(ctx);
        case "/api/teacher/billing/portal": return handlePortal(ctx);
        case "/api/teacher/billing/confirm": return handleConfirm(ctx);
        default: return null;
    }
};
