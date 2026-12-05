import { createClient } from "@libsql/client/web";
import type { Client } from "@libsql/client";
import { handleSync } from "./sync";
import { handleLearnSync } from "./learnSync";
import { getEntitlement } from "./pro";
import { applyDodoEvent, billingConfigured, confirmSubscription, createCheckout, createPortal, customerIdFor, verifyWebhook, type Plan } from "./dodo";
import { adBillingConfigured, advertiserSummary, applyAdPaymentEvent, applyAdSubscriptionEvent, confirmAdPayment, confirmAdSubscription, createAdCheckout, enableAdvertiserAccess, getOrders, hasAdvertiserAccess, saveOrder, StaleAdvertiserPriceError, submitOrder } from "./advertiser";
import { isOrderKind } from "../../lib/adPlans";
import { handleTeacherApi, isTeacherPath } from "./teacherDispatch";
import { studentLinkFor, teacherMe } from "./teacher";
import { applyTeacherSubscriptionEvent } from "./teacherBilling";
import { createAuth, isAllowedOrigin, signupCaptchaSiteKey, type AuthDeps } from "./auth";
import { emailConfigured } from "./email";
import { hasSessionCookie, isVerified, toSessionUser, gateOn } from "./session";
import type { Env } from "./env";

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

/** Only tolerate the missing advertiser migration; all other database errors must remain visible. */
function missingAdvertiserMigration(error: unknown): string | undefined {
    if (!(error instanceof Error)) return;
    if (/no such column: (?:ad_order\.)?(?:provider_subscription_id|billing_status|billing_period_end|billing_event_at|cancel_at_period_end)\b/i.test(error.message)) return "0007";
    if (/no such column: (?:ad_order\.)?order_id\b/i.test(error.message)) return "0008";
    const table = /no such table:\s*(?:main\.)?(ad_order|advertiser_access)\b/i.exec(error.message)?.[1];
    return table === "ad_order" ? "0005" : table === "advertiser_access" ? "0006" : undefined;
}

export { hasSessionCookie };

/** Signed-out requests (most traffic: every page view calls /api/me) never touch the database. */
const sessionFor = (auth: ReturnType<typeof createAuth>, request: Request) =>
    hasSessionCookie(request) ? auth.api.getSession({ headers: request.headers }) : Promise.resolve(null);

export async function handle(request: Request, env: Env, auth: ReturnType<typeof createAuth>, client?: Client): Promise<Response> {
    // Pages serves "/api/me/" and "/api/me" alike; normalise the trailing slash.
    const pathname = new URL(request.url).pathname.replace(/(.)\/$/, "$1");
    if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
        // Better Auth does not match "/sign-out/"; hand it the normalised URL.
        const url = new URL(request.url);
        if (url.pathname !== pathname) { url.pathname = pathname; return auth.handler(new Request(url, request)); }
        return auth.handler(request);
    }
    if (pathname === "/api/billing/webhook" && request.method === "POST") {
        const body = await request.text();
        if (!(await verifyWebhook(request.headers, body, env.DODO_PAYMENTS_WEBHOOK_KEY ?? ""))) return json({ error: "Invalid signature" }, 401);
        if (!client) return json({ error: "Not found" }, 404);
        let event;
        try { event = JSON.parse(body); } catch { return json({ error: "Invalid JSON" }, 400); }
        if (event?.type === "payment.succeeded") return json({ result: await applyAdPaymentEvent(client, event) });
        const teacherResult = await applyTeacherSubscriptionEvent(client, request.headers.get("webhook-id") ?? "", event ?? {});
        if (teacherResult) return json({ result: teacherResult });
        const advertiser = await applyAdSubscriptionEvent(client, event ?? {});
        return json({ result: advertiser ?? await applyDodoEvent(client, request.headers.get("webhook-id") ?? "", event ?? {}) });
    }
    if (pathname.startsWith("/api/advertiser") && client) {
        const session = await sessionFor(auth, request);
        if (!session) return json({ error: "Sign in first" }, 401);
        try {
            if (pathname === "/api/advertiser/enable" && request.method === "POST") {
                if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return json({ error: "Expected JSON" }, 415);
                const body = await request.json().catch(() => null) as { accepted?: unknown } | null;
                if (body?.accepted !== true) return json({ error: "Accept to enable advertiser features." }, 400);
                await enableAdvertiserAccess(client, session.user.id);
                return json({ enabled: true });
            }
            if (!await hasAdvertiserAccess(client, session.user.id)) return json({ error: "Enable advertiser features to continue." }, 403);
            if (pathname === "/api/advertiser" && request.method === "GET") return json({ orders: await getOrders(client, session.user.id) });
            if (request.method !== "POST") return json({ error: "Not found" }, 404);
            const body = (await request.json().catch(() => ({}))) as { kind?: unknown; details?: Record<string, string>; term?: unknown; paymentId?: string; subscriptionId?: string; orderId?: string };
            if (body.orderId !== undefined && (typeof body.orderId !== "string" || !/^[a-f0-9-]{32,36}$/i.test(body.orderId))) return json({ error: "Invalid order ID" }, 400);
            if (pathname === "/api/advertiser") {
                const res = await saveOrder(client, session.user.id, body);
                return res.ok ? json({ order: res.order }) : json({ error: res.error, fields: res.fields }, res.status);
            }
            if (pathname === "/api/advertiser/submit") {
                const res = await submitOrder(client, session.user.id, body.kind, body.orderId);
                return res.ok ? json({ order: res.order }) : json({ error: res.error }, res.status);
            }
            if (pathname === "/api/advertiser/checkout") {
                if (!isOrderKind(body.kind)) return json({ error: "Unknown order type" }, 400);
                if (!adBillingConfigured(env, body.kind)) return json({ error: "Payments are not open yet" }, 503);
                try {
                    const url = await createAdCheckout(env, client, session.user, body.kind, `${new URL(env.BETTER_AUTH_URL).origin}/advertise/?ad_kind=${body.kind}`, body.orderId);
                    return url ? json({ url }) : json({ error: "Save your details first, or this order is already paid" }, 409);
                } catch (e) {
                    if (missingAdvertiserMigration(e)) throw e;
                    if (e instanceof StaleAdvertiserPriceError) return json({ error: e.message }, 409);
                    console.error("Advertiser checkout failed", e);
                    return json({ error: "Checkout could not be opened. Please contact us before trying another payment." }, 503);
                }
            }
            if (pathname === "/api/advertiser/confirm") {
                if (!env.DODO_PAYMENTS_API_KEY) return json({ error: "Payments are not open yet" }, 503);
                if (typeof body.subscriptionId === "string" && /^sub_\w+$/.test(body.subscriptionId)) {
                    return json({ result: await confirmAdSubscription(client, env, session.user.id, body.subscriptionId) });
                }
                if (typeof body.paymentId !== "string" || !/^pay_\w+$/.test(body.paymentId)) return json({ error: "Unknown payment" }, 400);
                return json({ result: await confirmAdPayment(client, env, session.user.id, body.paymentId) });
            }
            return json({ error: "Not found" }, 404);
        } catch (e) {
            const migration = missingAdvertiserMigration(e);
            if (!migration) throw e;
            console.error(`Advertiser database migration ${migration} is not applied`);
            return json({ error: `Advertiser accounts are unavailable: database migration ${migration} is not applied.` }, 503);
        }
    }
    if ((pathname === "/api/billing/checkout" || pathname === "/api/billing/portal" || pathname === "/api/billing/confirm") && request.method === "POST" && client) {
        const session = await sessionFor(auth, request);
        if (!session) return json({ error: "Sign in first" }, 401);
        if (!billingConfigured(env)) return json({ error: "Billing is not available yet" }, 503);
        const origin = new URL(env.BETTER_AUTH_URL).origin;
        if (pathname === "/api/billing/confirm") {
            const { subscriptionId } = (await request.json().catch(() => ({}))) as { subscriptionId?: string };
            if (!subscriptionId || !/^sub_\w+$/.test(subscriptionId)) return json({ error: "Unknown subscription" }, 400);
            return json({ result: await confirmSubscription(client, env, session.user.id, subscriptionId) });
        }
        if (pathname === "/api/billing/portal") {
            const customerId = await customerIdFor(client, session.user.id);
            return customerId ? json({ url: await createPortal(env, customerId, `${origin}/pro/`) }) : json({ error: "No subscription to manage" }, 404);
        }
        const { plan } = (await request.json().catch(() => ({}))) as { plan?: string };
        if (plan !== "monthly" && plan !== "yearly") return json({ error: "Unknown plan" }, 400);
        const entitlement = await getEntitlement(client, env, session.user);
        if (entitlement.source === "dodo" && entitlement.pro) return json({ error: "Already subscribed" }, 409);
        return json({ url: await createCheckout(env, session.user, plan as Plan, `${origin}/pro/`, entitlement.trialEligible) });
    }
    if (isTeacherPath(pathname) && client) {
        const session = await sessionFor(auth, request);
        if (!session) return json({ error: "Sign in first" }, 401);
        return handleTeacherApi({ request, pathname, client, env, user: session.user, json });
    }
    if (pathname === "/api/auth-config" && request.method === "GET") return json({ signupCaptchaSiteKey: signupCaptchaSiteKey(env), emailVerification: emailConfigured(env), gates: { material: gateOn(env.MATERIAL_REQUIRE_ACCOUNT), learn: gateOn(env.LEARN_REQUIRE_ACCOUNT) } });
    if (pathname === "/api/me" && request.method === "GET") {
        const session = await sessionFor(auth, request);
        if (!session) return json({ user: null, pro: false });
        const user = toSessionUser(env, session.user);
        // Entitlement is server-side only: subscription rows, or PRO_GRANT_EMAILS.
        const ent = client ? await getEntitlement(client, env, session.user) : { pro: false, proUntil: null, source: null, trial: false, renews: false, trialEligible: true };
        let advertiser = null;
        if (client) {
            try { advertiser = await advertiserSummary(client, session.user.id); }
            catch (e) {
                const migration = missingAdvertiserMigration(e);
                if (!migration) throw e;
                console.error(`Advertiser database migration ${migration} is not applied; returning account without advertiser details`);
            }
        }
        const teacher = client ? await teacherMe(client, env, session.user) : null;
        const teacherLink = client ? await studentLinkFor(client, session.user.id, env) : null;
        return json({ user, ...ent, advertiser, teacher, teacherLink });
    }
    if (pathname === "/api/learn-sync" && client) {
        const session = await sessionFor(auth, request);
        if (!session) return json({ error: "Sign in to sync" }, 401);
        if (!isVerified(env, session.user)) return json({ error: "verify_required" }, 403);
        const { pro } = await getEntitlement(client, env, session.user);
        return handleLearnSync(request, client, session.user.id, { pro });
    }
    if (pathname === "/api/sync" && client) {
        const session = await sessionFor(auth, request);
        if (!session) return json({ error: "Sign in to sync" }, 401);
        if (!isVerified(env, session.user)) return json({ error: "verify_required" }, 403);
        const { pro } = await getEntitlement(client, env, session.user);
        return handleSync(request, client, session.user.id, { pro });
    }
    return json({ error: "Not found" }, 404);
}

/** Per-request entry used by `functions/api/[[path]].ts`: origin check, DB client, route, cleanup. */
const REQUIRED: (keyof Env)[] = ["TURSO_DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "ALLOWED_ORIGINS"];

/** Deployed (non-localhost) environments must send verification and reset email; otherwise sign-ups would silently skip verification. */
const LOCAL_URL = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

export async function handleRequest(request: Request, env: Env, waitUntil?: AuthDeps["waitUntil"]): Promise<Response> {
    const missing = [...REQUIRED, ...(LOCAL_URL.test(env.BETTER_AUTH_URL ?? "") ? [] : ["RESEND_API_KEY" as const])].filter(k => !env[k]);
    if (missing.length) {
        console.error(`Account API misconfigured; missing: ${missing.join(", ")}`);
        return json({ error: "Account service is not configured", missing }, 503);
    }
    const origin = request.headers.get("origin");
    if (origin && !isAllowedOrigin(env, origin)) return json({ error: "Origin not allowed" }, 403);
    const client = createClient({ url: env.TURSO_DATABASE_URL.replace(/^libsql:/, "https:"), authToken: env.TURSO_AUTH_TOKEN });
    try {
        return await handle(request, env, createAuth(env, client, { waitUntil }), client);
    } catch (e) {
        console.error("Account API error", e);
        return json({ error: "Account service error", detail: e instanceof Error ? e.message : String(e) }, 500);
    } finally {
        client.close();
    }
}
