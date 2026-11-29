import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import type { Env } from "./env";
import { applyTeacherSubscriptionEvent, teacherBillingRoute, teacherPlan } from "./teacherBilling";
import type { TeacherCtx } from "./teacherRoutes";

const env: Env = { TURSO_DATABASE_URL: "", BETTER_AUTH_SECRET: "x", BETTER_AUTH_URL: "http://localhost:4321", ALLOWED_ORIGINS: "", TEACHER_GRANT_EMAILS: "Grant@Example.com", TEACHER_SCHOOL_EMAILS: "school@example.com" };
let client: Client;
const sql = (f: string) => readFileSync(new URL(`../../../db/account-migrations/${f}`, import.meta.url), "utf8");
const user = { id: "u1", email: "t@example.com", name: "T" };
const NOW = Date.parse("2030-01-15T00:00:00Z");
const FUTURE = "2030-02-15T00:00:00Z";

beforeAll(async () => {
    client = createClient({ url: "file::memory:" });
    await client.executeMultiple(sql("0010_teacher_billing.sql"));
    await client.executeMultiple(`create table teacher_profile (user_id text primary key, display_name text);`);
});
afterAll(() => client.close());
beforeEach(async () => { await client.executeMultiple(`delete from teacher_subscription; delete from billing_event; delete from teacher_profile;`); });

const ev = (type: string, o: Record<string, unknown> = {}, timestamp = "2030-01-01T00:00:00Z") => ({ type, timestamp, data: { subscription_id: "sub_1", customer: { customer_id: "cus_1" }, metadata: { user_id: "u1", kind: "teacher", plan: "yearly" }, next_billing_date: FUTURE, ...o } });
const ctx = (path: string, body: unknown, over: Partial<TeacherCtx> = {}): TeacherCtx => ({
    request: new Request(`http://localhost:4321${path}`, { method: "POST", body: JSON.stringify(body) }), pathname: path, client, env: { ...env, DODO_PAYMENTS_API_KEY: "k", DODO_PRODUCT_TEACHER_MONTHLY: "pm", DODO_PRODUCT_TEACHER_YEARLY: "py" }, user,
    json: (b, status = 200) => new Response(JSON.stringify(b), { status }), ...over,
});

test("free by default, limit 3", async () => {
    expect(await teacherPlan(client, env, user, NOW)).toEqual({ plan: "free", studentLimit: 3, billing: null });
});

test("grant and school emails override (case-insensitive)", async () => {
    expect(await teacherPlan(client, env, { id: "g", email: "GRANT@example.com" })).toMatchObject({ plan: "premium", studentLimit: 500, billing: { source: "grant" } });
    expect(await teacherPlan(client, env, { id: "s", email: "school@example.com" })).toMatchObject({ plan: "school", studentLimit: 5000 });
});

test("non-teacher events are not handled", async () => {
    expect(await applyTeacherSubscriptionEvent(client, "w0", { type: "subscription.active", data: { subscription_id: "sub_9", metadata: { user_id: "u1" } } })).toBeNull();
    expect(await applyTeacherSubscriptionEvent(client, "w0", {})).toBeNull();
});

test("active subscription makes premium; duplicates and stale events are dropped", async () => {
    expect(await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active"), NOW)).toBe("applied");
    expect(await teacherPlan(client, env, user, NOW)).toMatchObject({ plan: "premium", studentLimit: 500, billing: { status: "active", periodEnd: new Date(FUTURE).toISOString(), cancelAtPeriodEnd: false, source: "dodo" } });
    expect(await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active"), NOW)).toBe("duplicate");
    // An older event delivered late must not overwrite newer state.
    expect(await applyTeacherSubscriptionEvent(client, "w2", ev("subscription.failed", {}, "2029-12-01T00:00:00Z"), NOW)).toBe("stale");
    expect((await teacherPlan(client, env, user, NOW)).plan).toBe("premium");
});

test("cancelled keeps access to period end and flags cancel_at_period_end; failed/expired revoke now", async () => {
    await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active"), NOW);
    await applyTeacherSubscriptionEvent(client, "w2", ev("subscription.cancelled", { status: "cancelled" }, "2030-01-10T00:00:00Z"), NOW);
    expect(await teacherPlan(client, env, user, NOW)).toMatchObject({ plan: "premium", billing: { cancelAtPeriodEnd: true } });
    expect((await teacherPlan(client, env, user, Date.parse(FUTURE) + 1)).plan).toBe("free");
    await applyTeacherSubscriptionEvent(client, "w3", ev("subscription.failed", { status: "failed" }, "2030-01-11T00:00:00Z"), NOW);
    const lapsed = await teacherPlan(client, env, user, NOW + 1);
    expect(lapsed).toMatchObject({ plan: "free", studentLimit: 3, billing: { status: "failed" } });
    await applyTeacherSubscriptionEvent(client, "w4", ev("subscription.expired", { status: "expired" }, "2030-01-12T00:00:00Z"), NOW);
    expect((await teacherPlan(client, env, user, NOW + 1)).plan).toBe("free");
});

test("school plan row gives 5000 and plan survives events without metadata.plan", async () => {
    await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active", { metadata: { user_id: "u1", kind: "teacher", plan: "school" } }), NOW);
    expect(await teacherPlan(client, env, user, NOW)).toMatchObject({ plan: "school", studentLimit: 5000 });
    await applyTeacherSubscriptionEvent(client, "w2", ev("subscription.renewed", { metadata: { user_id: "u1", kind: "teacher" } }, "2030-01-05T00:00:00Z"), NOW);
    expect((await teacherPlan(client, env, user, NOW)).plan).toBe("school");
});

test("a subscription id bound to one user cannot be claimed by another", async () => {
    await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active"), NOW);
    const other = ev("subscription.active", { metadata: { user_id: "u2", kind: "teacher" } });
    expect(await applyTeacherSubscriptionEvent(client, "w2", other, NOW)).toBe("ignored");
    expect((await teacherPlan(client, env, { id: "u2", email: "o@example.com" }, NOW)).plan).toBe("free");
});

test("checkout rejects non-teachers, unknown plans, unconfigured billing and existing premium", async () => {
    const res = await teacherBillingRoute(ctx("/api/teacher/checkout", { plan: "monthly" }));
    expect(res!.status).toBe(403);
    expect(await res!.json()).toMatchObject({ code: "not_teacher" });
    await client.execute(`insert into teacher_profile (user_id, display_name) values ('u1', 'T')`);
    expect((await teacherBillingRoute(ctx("/api/teacher/checkout", { plan: "weekly" })))!.status).toBe(400);
    expect((await teacherBillingRoute(ctx("/api/teacher/checkout/", { plan: "monthly" }, { env })))!.status).toBe(503);
    await applyTeacherSubscriptionEvent(client, "w1", ev("subscription.active"), Date.now());
    await client.execute(`update teacher_subscription set period_end = ${Date.now() + 1e9}`);
    expect((await teacherBillingRoute(ctx("/api/teacher/checkout", { plan: "monthly" })))!.status).toBe(409);
});

test("checkout sends teacher metadata, no trial, and returns the Dodo url", async () => {
    await client.execute(`insert into teacher_profile (user_id, display_name) values ('u1', 'T')`);
    const real = globalThis.fetch;
    let sent: any;
    globalThis.fetch = (async (_u: unknown, init: RequestInit) => { sent = JSON.parse(String(init.body)); return new Response(JSON.stringify({ checkout_url: "https://pay/x" })); }) as unknown as typeof fetch;
    try {
        const res = await teacherBillingRoute(ctx("/api/teacher/checkout", { plan: "yearly" }));
        expect(await res!.json()).toEqual({ url: "https://pay/x" });
    } finally { globalThis.fetch = real; }
    expect(sent.metadata).toEqual({ user_id: "u1", kind: "teacher", plan: "yearly" });
    expect(sent.product_cart[0].product_id).toBe("py");
    expect(sent.return_url).toBe("http://localhost:4321/teacher/settings/");
    expect(JSON.stringify(sent)).not.toContain("trial");
});

test("confirm applies only the caller's teacher subscriptions", async () => {
    await client.execute(`insert into teacher_profile (user_id, display_name) values ('u1', 'T')`);
    const real = globalThis.fetch;
    let meta: unknown = { user_id: "u1", kind: "teacher", plan: "monthly" };
    globalThis.fetch = (async () => new Response(JSON.stringify({ subscription_id: "sub_5", status: "active", next_billing_date: FUTURE, metadata: meta }))) as unknown as typeof fetch;
    try {
        expect((await (await teacherBillingRoute(ctx("/api/teacher/billing/confirm", { subscriptionId: "bad id" })))!.json())).toMatchObject({ code: "invalid" });
        meta = { user_id: "someone-else", kind: "teacher" };
        expect(await (await teacherBillingRoute(ctx("/api/teacher/billing/confirm", { subscriptionId: "sub_5" })))!.json()).toEqual({ result: "ignored" });
        meta = { user_id: "u1", kind: "pro" };
        expect(await (await teacherBillingRoute(ctx("/api/teacher/billing/confirm", { subscriptionId: "sub_5" })))!.json()).toEqual({ result: "ignored" });
        meta = { user_id: "u1", kind: "teacher", plan: "monthly" };
        expect(await (await teacherBillingRoute(ctx("/api/teacher/billing/confirm", { subscriptionId: "sub_5" })))!.json()).toEqual({ result: "applied" });
    } finally { globalThis.fetch = real; }
});

test("portal needs a Dodo customer; unrelated paths return null", async () => {
    await client.execute(`insert into teacher_profile (user_id, display_name) values ('u1', 'T')`);
    expect((await teacherBillingRoute(ctx("/api/teacher/billing/portal", {})))!.status).toBe(404);
    expect(await teacherBillingRoute(ctx("/api/teacher/roster", {}))).toBeNull();
});
