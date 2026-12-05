import { adPriceInCents } from "../../lib/adPlans";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "./auth";
import { handle, handleRequest } from "./handler";
import { resendSender, resetPasswordEmail, verificationEmail, type AuthEmail } from "./email";
import type { Env } from "./env";

const env: Env = {
    TURSO_DATABASE_URL: "file::memory:",
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
    BETTER_AUTH_URL: "http://localhost:4321",
    ALLOWED_ORIGINS: "http://localhost:4321",
    PRO_GRANT_EMAILS: "sync@example.com,window-pro@example.com,learn-window-pro@example.com,learn-merge-pro@example.com",
    DODO_PAYMENTS_WEBHOOK_KEY: "whsec_" + btoa("dodo-test-signing-key"),
};
let client: Client;
let auth: ReturnType<typeof createAuth>;
const call = (path: string, init?: RequestInit) => handle(new Request(`http://localhost:4321${path}`, { headers: { origin: "http://localhost:4321", "content-type": "application/json" }, ...init }), env, auth, client);

beforeAll(async () => {
    client = createClient({ url: "file::memory:" });
    auth = createAuth(env, client);
    const { runMigrations } = await getMigrations(auth.options);
    await runMigrations();
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0002_sync.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0003_pro.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0004_learn.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0005_advertiser.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0006_advertiser_access.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0007_advertiser_subscriptions.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0008_repeat_blog_reviews.sql", import.meta.url), "utf8"));
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0014_history_archive.sql", import.meta.url), "utf8"));
});
afterAll(() => client.close());

/** Records every statement sent through the libSQL client. */
function recording(inner: Client) {
    const sql: string[] = [];
    const text = (stmt: unknown) => typeof stmt === "string" ? stmt : (stmt as { sql: string }).sql;
    const proxy = new Proxy(inner, {
        get(target, key, receiver) {
            if (key === "execute") return (stmt: unknown, ...rest: unknown[]) => { sql.push(text(stmt)); return (target.execute as (...a: unknown[]) => unknown)(stmt, ...rest); };
            if (key === "batch") return (stmts: unknown[], ...rest: unknown[]) => { sql.push(...stmts.map(text)); return (target.batch as (...a: unknown[]) => unknown)(stmts, ...rest); };
            const value = Reflect.get(target, key, receiver);
            return typeof value === "function" ? value.bind(target) : value;
        },
    });
    return { client: proxy, sql };
}

describe("database load", () => {
    test("a signed-out /api/me never queries the database", async () => {
        const rec = recording(client);
        const res = await handle(new Request("http://localhost:4321/api/me", { headers: { origin: "http://localhost:4321" } }), env, createAuth(env, rec.client), rec.client);
        expect(await res.json()).toEqual({ user: null, pro: false });
        expect(rec.sql).toEqual([]);
    });

    test("a signed-in request on a fresh auth instance does not introspect the schema", async () => {
        const email = `load-${crypto.randomUUID()}@example.com`;
        // Own IP so this sign-up does not use up the shared rate-limit bucket of later tests.
        const up = await call("/api/auth/sign-up/email", { method: "POST", headers: { origin: "http://localhost:4321", "content-type": "application/json", "cf-connecting-ip": "203.0.113.77" }, body: JSON.stringify({ email, password: "correct horse battery", name: "Load" }) });
        const cookie = (up.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
        const rec = recording(client);
        const me = await handle(new Request("http://localhost:4321/api/me", { headers: { cookie, origin: "http://localhost:4321" } }), env, createAuth(env, rec.client), rec.client);
        const body = (await me.json()) as { user: { email: string; emailVerified: boolean } };
        expect(body.user.email).toBe(email);
        // No email sender in this environment, so verification is off and nobody is locked out of gated features.
        expect(body.user.emailVerified).toBe(true);
        expect(rec.sql.some(q => /sqlite_master|sqlite_schema|pragma_table_info|PRAGMA table_info/i.test(q))).toBe(false);
    });
});

test("anonymous /api/me is not signed in and not Pro", async () => {
    const body = await (await call("/api/me")).json();
    expect(body).toEqual({ user: null, pro: false });
});

test("unknown routes 404", async () => {
    expect((await call("/api/nope")).status).toBe(404);
});

test("Pages Functions routes include the advertiser endpoints", () => {
    const routes = JSON.parse(readFileSync(new URL("../../../public/_routes.json", import.meta.url), "utf8")) as { include: string[] };
    expect(routes.include).toContain("/api/advertiser");
    expect(routes.include).toContain("/api/advertiser/*");
});

test("email and password sign-up and sign-in work without an email service", async () => {
    const up = await call("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ email: "pw@example.com", password: "correct horse battery", name: "Pw User" }) });
    expect(up.status).toBe(200);
    expect((await call("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email: "pw@example.com", password: "wrong password!!" }) })).status).toBe(401);
    const ok = await call("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email: "pw@example.com", password: "correct horse battery" }) });
    expect(ok.status).toBe(200);
    const cookie = (ok.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
    const me = await (await call("/api/me", { headers: { cookie, origin: "http://localhost:4321" } })).json() as any;
    expect(me.user.email).toBe("pw@example.com");
    expect(me.pro).toBe(false);
});

test("missing advertiser migration does not break signed-in accounts, but advertiser endpoints report unavailability", async () => {
    const oldDb = createClient({ url: "file::memory:" });
    const oldAuth = createAuth(env, oldDb);
    try {
        const { runMigrations } = await getMigrations(oldAuth.options);
        await runMigrations();
        await oldDb.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0003_pro.sql", import.meta.url), "utf8"));
        const request = (path: string, init: RequestInit = {}, cookie = "") => handle(new Request(`http://localhost:4321${path}`, { ...init, headers: { cookie, origin: "http://localhost:4321", "content-type": "application/json" } }), env, oldAuth, oldDb);
        const up = await request("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ email: "old-db@example.com", password: "correct horse battery", name: "Old DB" }) });
        expect(up.status).toBe(200);
        const cookie = (up.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
        const me = await request("/api/me/", {}, cookie);
        expect(me.status).toBe(200);
        expect(await me.json()).toMatchObject({ user: { email: "old-db@example.com" }, pro: false, advertiser: null });
        const ads = await request("/api/advertiser/", {}, cookie);
        expect(ads.status).toBe(503);
        expect(await ads.json()).toMatchObject({ error: "Advertiser accounts are unavailable: database migration 0006 is not applied." });
    } finally { oldDb.close(); }
});

test("short passwords are rejected", async () => {
    const res = await call("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ email: "short@example.com", password: "short", name: "S" }) });
    expect(res.status).toBe(400);
});

test("origin allow-list: local dev accepts any localhost port, production list is strict", async () => {
    const { isAllowedOrigin } = await import("./auth");
    expect(isAllowedOrigin(env, "http://localhost:5555")).toBe(true);
    expect(isAllowedOrigin(env, "http://127.0.0.1:4347")).toBe(true);
    expect(isAllowedOrigin(env, "https://evil.example")).toBe(false);
    const prod = { ...env, BETTER_AUTH_URL: "https://www.ninjatype.com", ALLOWED_ORIGINS: "https://www.ninjatype.com" };
    expect(isAllowedOrigin(prod, "https://www.ninjatype.com")).toBe(true);
    expect(isAllowedOrigin(prod, "http://localhost:4347")).toBe(false);
});

test("history sync: auth required, idempotent push, pull by cursor, clear blocks stale devices", async () => {
    expect((await call("/api/sync")).status).toBe(401);
    await call("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ email: "sync@example.com", password: "correct horse battery", name: "Sync" }) });
    const ok = await call("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email: "sync@example.com", password: "correct horse battery" }) });
    const cookie = (ok.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
    const sync = (path: string, init: RequestInit = {}) => handle(new Request(`http://localhost:4321${path}`, { ...init, headers: { cookie, origin: "http://localhost:4321", "content-type": "application/json" } }), env, auth, client);
    const session = (id: string) => ({ id, timestamp: 1000, wpm: 60, cpm: 300, accuracy: 98, errors: 1, duration: 30, mode: "time" });
    const body = JSON.stringify({ sessions: [session("a"), session("b"), { id: "bad" }], days: ["2026-01-01", "nope"], clearedSeen: 0 });
    const first = await (await sync("/api/sync", { method: "POST", body })).json() as any;
    expect(first).toMatchObject({ accepted: 2, days: 1, rejected: 1 });
    await sync("/api/sync", { method: "POST", body }); // duplicate push is a no-op
    const pulled = await (await sync("/api/sync?since=0")).json() as any;
    expect(pulled.sessions.map((s: any) => s.id).sort()).toEqual(["a", "b"]);
    expect(pulled.days).toEqual(["2026-01-01"]);
    expect((await (await sync(`/api/sync?since=${pulled.cursor}`)).json() as any).sessions).toEqual([]);
    const cleared = await (await sync("/api/sync", { method: "DELETE" })).json() as any;
    expect(cleared.clearedAt).toBeGreaterThan(0);
    expect((await sync("/api/sync", { method: "POST", body })).status).toBe(409);
    expect((await (await sync("/api/sync?since=0")).json() as any).sessions).toEqual([]);
});

let ipCounter = 0;
async function signUpCookie(email: string) {
    // Better Auth rate-limits sign-in per IP (3 / 10s); give each test user its own address.
    const ip = `10.0.0.${++ipCounter}`;
    const req = (path: string, init: RequestInit = {}, cookie = "") => handle(new Request(`http://localhost:4321${path}`, { ...init, headers: { cookie, origin: "http://localhost:4321", "content-type": "application/json", "cf-connecting-ip": ip } }), env, auth, client);
    await req("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ email, password: "correct horse battery", name: "T" }) });
    const ok = await req("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email, password: "correct horse battery" }) });
    const cookie = (ok.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
    const as = (path: string, init: RequestInit = {}) => req(path, init, cookie);
    return { as, cookie, me: async () => (await as("/api/me")).json() as Promise<any> };
}

test("free verified users can sync; unverified users are refused (403) on both endpoints", async () => {
    const u = await signUpCookie("free@example.com");
    expect(await u.me()).toMatchObject({ pro: false, source: null });
    expect((await u.as("/api/sync?since=0")).status).toBe(200);
    expect((await u.as("/api/learn-sync")).status).toBe(200);
    await client.execute({ sql: `update user set emailVerified = 0 where email = ?`, args: ["free@example.com"] });
    const strict = { ...env, RESEND_API_KEY: "re_test" };
    const asStrict = (path: string) => handle(new Request(`http://localhost:4321${path}`, { headers: { cookie: u.cookie, origin: "http://localhost:4321" } }), strict, auth, client);
    for (const path of ["/api/sync?since=0", "/api/learn-sync"]) {
        const res = await asStrict(path);
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: "verify_required" });
    }
});

const DAY = 86_400_000;
const syncSession = (id: string, timestamp: number) => ({ id, timestamp, wpm: 60, cpm: 300, accuracy: 98, errors: 1, duration: 30, mode: "time" });

test("history sync window: free downloads 14 days, Pro downloads all, uploads keep old rows", async () => {
    const free = await signUpCookie("window-free@example.com");
    const pro = await signUpCookie("window-pro@example.com");
    const now = Date.now();
    const body = JSON.stringify({ sessions: [syncSession("new", now - DAY), syncSession("edge", now - 13 * DAY), syncSession("old", now - 40 * DAY)], days: ["2020-01-01"], clearedSeen: 0 });
    for (const u of [free, pro]) expect(await (await u.as("/api/sync", { method: "POST", body })).json()).toMatchObject({ accepted: 3 });
    const ids = async (u: typeof free, since = 0) => ((await (await u.as(`/api/sync?since=${since}`)).json() as any).sessions as any[]).map(s => s.id).sort();
    expect(await ids(free)).toEqual(["edge", "new"]);
    expect(await ids(pro)).toEqual(["edge", "new", "old"]);
    expect((await (await free.as("/api/sync?since=0")).json() as any).days).toEqual(["2020-01-01"]);
    // A free device that only holds recent rows pushes again: stored old rows are kept, and Pro-visible data is unchanged.
    await free.as("/api/sync", { method: "POST", body: JSON.stringify({ sessions: [syncSession("newer", now)], days: [], clearedSeen: 0 }) });
    const rows = await client.execute({ sql: `select id from synced_session where user_id = ? order by id`, args: [(await free.me()).user.id] });
    expect(rows.rows.map(r => String(r.id))).toEqual(["edge", "new", "newer", "old"]);
});

test("history sync caps stored sessions per user and drops the oldest", async () => {
    const { MAX_SYNCED_SESSIONS_FREE } = await import("./sync");
    const free = await signUpCookie("cap-free@example.com");
    const userId = (await free.me()).user.id;
    const now = Date.now();
    const stmts = Array.from({ length: MAX_SYNCED_SESSIONS_FREE }, (_, i) => ({ sql: `insert into synced_session (user_id, id, ts, data, server_at) values (?, ?, ?, ?, ?)`, args: [userId, `s${i}`, now - (i + 1) * 1000, "{}", i] }));
    await client.batch(stmts, "write");
    await free.as("/api/sync", { method: "POST", body: JSON.stringify({ sessions: [syncSession("fresh", now)], days: [], clearedSeen: 0 }) });
    const count = await client.execute({ sql: `select count(*) n, sum(id = 'fresh') f, sum(id = ?) o from synced_session where user_id = ?`, args: [`s${MAX_SYNCED_SESSIONS_FREE - 1}`, userId] });
    expect(Number(count.rows[0].n)).toBe(MAX_SYNCED_SESSIONS_FREE);
    expect(Number(count.rows[0].f)).toBe(1);
    expect(Number(count.rows[0].o)).toBe(0);
});

test("a Free push rotates only Free uploads and leaves the Pro archive available on upgrade", async () => {
    const { handleSync, MAX_SYNCED_SESSIONS_FREE } = await import("./sync");
    const u = await signUpCookie("archive-downgrade@example.com");
    const userId = (await u.me()).user.id;
    const now = Date.now();
    const post = (id: string, timestamp: number, pro: boolean) => handleSync(new Request("http://localhost/api/sync", {
        method: "POST", body: JSON.stringify({ sessions: [syncSession(id, timestamp)] }),
    }), client, userId, { pro, now });
    expect((await post("archive", now - 90 * DAY, true)).status).toBe(200);
    await client.batch(Array.from({ length: MAX_SYNCED_SESSIONS_FREE }, (_, i) => {
        const s = syncSession(`free-${i}`, now - (i + 1) * DAY);
        return { sql: "insert into synced_session (user_id, id, ts, data, server_at) values (?, ?, ?, ?, ?)", args: [userId, s.id, s.timestamp, JSON.stringify(s), i + 1] };
    }), "write");
    expect((await post("recent", now, false)).status).toBe(200);
    const pools = await client.execute({ sql: "select pro_archive, count(*) n from synced_session where user_id = ? group by pro_archive order by pro_archive", args: [userId] });
    expect(pools.rows.map(row => [Number(row.pro_archive), Number(row.n)])).toEqual([[0, MAX_SYNCED_SESSIONS_FREE], [1, 1]]);
    const pull = async (pro: boolean) => {
        const request = new Request(`http://localhost/api/sync?since=${MAX_SYNCED_SESSIONS_FREE}`);
        return (await (await handleSync(request, client, userId, { pro, now })).json()) as { sessions: { id: string }[] };
    };
    expect((await pull(false)).sessions.map(s => s.id)).not.toContain("archive");
    expect((await pull(true)).sessions.map(s => s.id)).toContain("archive");
});

test("cursor pagination does not skip sessions behind a newer practice-day row", async () => {
    const { handleSync, PAGE } = await import("./sync");
    const u = await signUpCookie("sync-page@example.com");
    const userId = (await u.me()).user.id;
    const now = Date.now();
    await client.batch(Array.from({ length: PAGE + 2 }, (_, i) => {
        const s = syncSession(String(i), now);
        return { sql: "insert into synced_session (user_id, id, ts, data, server_at) values (?, ?, ?, ?, ?)", args: [userId, s.id, s.timestamp, JSON.stringify(s), i + 1] };
    }), "write");
    await client.execute({ sql: "insert into synced_day (user_id, day, server_at) values (?, ?, ?)", args: [userId, "2026-01-01", PAGE + 3] });
    const pull = async (since: number) => (await (await handleSync(new Request(`http://localhost/api/sync?since=${since}`), client, userId)).json()) as { sessions: { id: string }[]; days: string[]; cursor: number; more: boolean };
    const first = await pull(0);
    expect(first).toMatchObject({ cursor: PAGE, more: true, days: [] });
    expect(first.sessions).toHaveLength(PAGE);
    const second = await pull(first.cursor);
    expect(second).toMatchObject({ more: false, days: ["2026-01-01"] });
    expect(second.sessions.map(s => s.id)).toEqual([String(PAGE), String(PAGE + 1)]);
});

test("PRO_GRANT_EMAILS grants Pro without a subscription row", async () => {
    expect(await (await signUpCookie("sync@example.com")).me()).toMatchObject({ pro: true, source: "grant" });
});

const WEBHOOK_KEY = "whsec_" + btoa("dodo-test-signing-key");
async function sign(id: string, body: string, secret = WEBHOOK_KEY, ts = Math.floor(Date.now() / 1000)) {
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob(secret.replace(/^whsec_/, "")), c => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`)))));
    return { "webhook-id": id, "webhook-timestamp": String(ts), "webhook-signature": `v1,${sig}` };
}

test("billing webhook: signature required, subscription grants Pro, duplicates and stale events are ignored, cancel keeps the paid period", async () => {
    const u = await signUpCookie("paid@example.com");
    const userId = (await u.me()).user.id;
    const hook = async (id: string, event: object, headers?: Record<string, string>) => {
        const body = JSON.stringify(event);
        return handle(new Request("http://localhost:4321/api/billing/webhook", { method: "POST", body, headers: headers ?? (await sign(id, body)) }), env, auth, client);
    };
    const end = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const ev = (type: string, at: string, status: string, ends = end) => ({ type, timestamp: at, data: { payload_type: "Subscription", subscription_id: "sub_1", customer: { customer_id: "cus_1" }, status, metadata: { user_id: userId }, next_billing_date: ends } });

    expect((await hook("e0", ev("subscription.active", "2026-01-01T00:00:00Z", "active"), { "webhook-id": "e0", "webhook-timestamp": "1", "webhook-signature": "v1,AAAA" })).status).toBe(401);
    expect((await hook("e0", ev("subscription.active", "2026-01-01T00:00:00Z", "active"), await sign("e0", JSON.stringify(ev("subscription.active", "2026-01-01T00:00:00Z", "active")), "whsec_" + btoa("wrong")))).status).toBe(401);

    expect(await (await hook("e1", ev("subscription.active", "2026-01-02T00:00:00Z", "active"))).json()).toEqual({ result: "applied" });
    expect(await u.me()).toMatchObject({ pro: true, source: "dodo" });
    expect(await (await hook("e1", ev("subscription.active", "2026-01-02T00:00:00Z", "active"))).json()).toEqual({ result: "duplicate" });
    expect(await (await hook("e0b", ev("subscription.expired", "2026-01-01T00:00:00Z", "expired"))).json()).toEqual({ result: "stale" });
    expect((await u.me()).pro).toBe(true);
    // Cancelled keeps access to the end of the paid period; expiry ends it.
    expect(await (await hook("e2", ev("subscription.cancelled", "2026-01-03T00:00:00Z", "cancelled"))).json()).toEqual({ result: "applied" });
    expect((await u.me()).pro).toBe(true);
    expect(await (await hook("e3", ev("subscription.expired", "2026-01-04T00:00:00Z", "expired"))).json()).toEqual({ result: "applied" });
    expect((await u.me()).pro).toBe(false);
    expect(await (await hook("e4", { type: "payment.succeeded", data: {} })).json()).toEqual({ result: "ignored" });
});

test("confirm applies a subscription pulled from Dodo, only for its own user", async () => {
    const u = await signUpCookie("confirm@example.com");
    const other = await signUpCookie("confirm-other@example.com");
    const userId = (await u.me()).user.id;
    const realFetch = globalThis.fetch;
    const withDodo = { ...env, DODO_PAYMENTS_API_KEY: "dodo_test_x", DODO_PRODUCT_MONTHLY: "pdt_m", DODO_PRODUCT_YEARLY: "pdt_y" };
    globalThis.fetch = (async () => new Response(JSON.stringify({ subscription_id: "sub_c1", status: "active", customer: { customer_id: "cus_c1" }, metadata: { user_id: userId }, next_billing_date: new Date(Date.now() + 30 * 86_400_000).toISOString() })) ) as unknown as typeof fetch;
    try {
        const { confirmSubscription } = await import("./dodo");
        expect(await confirmSubscription(client, withDodo, userId, "sub_c1")).toBe("applied");
        expect(await confirmSubscription(client, withDodo, (await other.me()).user.id, "sub_c1")).toBe("ignored");
        expect(await u.me()).toMatchObject({ pro: true, source: "dodo" });
        expect((await other.me()).pro).toBe(false);
    } finally { globalThis.fetch = realFetch; }
});

test("free trial: first subscription is a trial, cancelling it stops the charge, and a returning subscriber's checkout has no trial", async () => {
    const u = await signUpCookie("trial@example.com");
    const userId = (await u.me()).user.id;
    expect(await u.me()).toMatchObject({ pro: false, trialEligible: true });
    const hook = async (id: string, event: object) => {
        const body = JSON.stringify(event);
        return handle(new Request("http://localhost:4321/api/billing/webhook", { method: "POST", body, headers: await sign(id, body) }), env, auth, client);
    };
    const created = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const trialEnd = new Date(Date.now() + 5 * 86_400_000).toISOString();
    const ev = (id: string, at: string, extra: object) => hook(id, { type: "subscription.updated", timestamp: at, data: { subscription_id: "sub_t", customer: { customer_id: "cus_t" }, status: "active", metadata: { user_id: userId }, created_at: created, trial_period_days: 7, next_billing_date: trialEnd, ...extra } });

    expect(await (await ev("t1", "2026-02-01T00:00:00Z", {})).json()).toEqual({ result: "applied" });
    expect(await u.me()).toMatchObject({ pro: true, source: "dodo", trial: true, renews: true, trialEligible: false, proUntil: trialEnd });
    // Cancelled in the portal during the trial: Pro runs to the trial end, nothing renews.
    await ev("t2", "2026-02-02T00:00:00Z", { cancel_at_next_billing_date: true });
    expect(await u.me()).toMatchObject({ pro: true, trial: true, renews: false });
    // Paid after the trial: next billing date is a period past the trial, so it is no longer a trial.
    const renewed = new Date(Date.now() + 35 * 86_400_000).toISOString();
    await ev("t3", "2026-02-03T00:00:00Z", { next_billing_date: renewed });
    expect(await u.me()).toMatchObject({ pro: true, trial: false, renews: true });

    // Lapsed returning subscriber: checkout overrides the product trial with 0 days.
    await client.execute({ sql: `update entitlement set period_end = ? where user_id = ?`, args: [Date.now() - 1000, userId] });
    const withDodo = { ...env, DODO_PAYMENTS_API_KEY: "dodo_test_x", DODO_PRODUCT_MONTHLY: "pdt_m", DODO_PRODUCT_YEARLY: "pdt_y" };
    const bodies: Record<string, unknown>[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: string, init?: RequestInit) => { bodies.push(JSON.parse(String(init?.body))); return Response.json({ checkout_url: "https://test.checkout/x" }); }) as unknown as typeof fetch;
    try {
        const checkout = (cookie: string) => handle(new Request("http://localhost:4321/api/billing/checkout", { method: "POST", body: JSON.stringify({ plan: "monthly" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", cookie } }), withDodo, auth, client);
        expect((await checkout(u.cookie)).status).toBe(200);
        expect(bodies[0].subscription_data).toEqual({ trial_period_days: 0 });
        const fresh = await signUpCookie("trial-new@example.com");
        expect((await checkout(fresh.cookie)).status).toBe(200);
        expect(bodies[1].subscription_data).toBeUndefined();
    } finally { globalThis.fetch = realFetch; }
});

test("lesson sync: free downloads 14 days of attempts but all progress, Pro downloads all, nothing is deleted", async () => {
    const free = await signUpCookie("learn-window@example.com");
    const pro = await signUpCookie("learn-window-pro@example.com");
    const now = Date.now();
    const attempt = (id: string, at: number) => ({ id, finger: "pointer", level: 1, mode: "words", wpm: 20, accuracy: 97, stars: 10, at });
    const level = { bestWPM: 20, bestAccuracy: 98, stars: 10, completed: true };
    const doc = { progress: { pointer: { bestWPM: 20, bestAccuracy: 98, levels: [level, level, level] } }, attempts: [attempt("recent", now - DAY), attempt("stale", now - 60 * DAY)] };
    for (const u of [free, pro]) {
        const posted = await (await u.as("/api/learn-sync", { method: "POST", body: JSON.stringify(doc) })).json() as any;
        expect(posted.doc.attempts.map((a: any) => a.id).sort()).toEqual(u === free ? ["recent"] : ["recent", "stale"]);
        const got = await (await u.as("/api/learn-sync")).json() as any;
        expect(got.doc.progress.pointer.levels[0].stars).toBe(10);
        expect(got.doc.attempts).toHaveLength(u === free ? 1 : 2);
    }
    const stored = await client.execute({ sql: `select data from synced_learn where user_id = ?`, args: [(await free.me()).user.id] });
    expect(JSON.parse(String(stored.rows[0].data)).attempts).toHaveLength(2);
});

test("lesson sync: merges best-of per level and never double counts key stats", async () => {
    expect((await call("/api/learn-sync")).status).toBe(401);
    const pro = await signUpCookie("learn-merge-pro@example.com");
    const post = (body: unknown) => pro.as("/api/learn-sync", { method: "POST", body: JSON.stringify(body) });
    const level = (stars: number, acc: number, completed: boolean, attempts = 20) => ({ bestWPM: stars * 2, bestAccuracy: acc, stars, completed, keyStats: { f: { attempts, errors: 1, latencySamples: attempts - 1, totalLatencyMs: 4000 } } });
    const levels = (first: ReturnType<typeof level>) => [first, level(0, 0, false, 0), level(0, 0, false, 0)];
    const attempt = (id: string) => ({ id, finger: "pointer", level: 1, mode: "words", wpm: 20, accuracy: 97, stars: 10, at: 1_700_000_000_000 });
    await post({ progress: { pointer: { bestWPM: 12, bestAccuracy: 90, levels: levels(level(6, 90, false, 30)) } }, attempts: [attempt("la-1")] });
    const merged = await (await post({ progress: { pointer: { bestWPM: 20, bestAccuracy: 98, levels: levels(level(10, 98, true, 20)) } }, attempts: [attempt("la-1"), attempt("la-2")] })).json() as any;
    expect(merged.doc.progress.pointer.levels[0]).toMatchObject({ stars: 10, bestAccuracy: 98, completed: true });
    expect(merged.doc.progress.pointer.levels[0].keyStats.f.attempts).toBe(30); // the larger copy wins, never summed
    expect(merged.doc.attempts.map((a: any) => a.id).sort()).toEqual(["la-1", "la-2"]);
    expect((await post({ progress: "junk", attempts: [{ id: 1 }] })).status).toBe(200);
    const got = await (await pro.as("/api/learn-sync")).json() as any;
    expect(got.doc.attempts).toHaveLength(2);
    expect((await pro.as("/api/learn-sync", { method: "DELETE" })).status).toBe(200);
    expect((await (await pro.as("/api/learn-sync")).json() as any).doc.attempts).toEqual([]);
});

const details = { brand: "Acme Keys", logoUrl: "https://acme.test/logo.png", websiteUrl: "https://acme.test/", landingUrl: "https://acme.test/ninja", description: "Mechanical keyboards for typists.", contactEmail: "hi@acme.test" };
const adEnv = { ...env, ADVERTISER_CHECKOUT_ENABLED: "true", DODO_PAYMENTS_API_KEY: "k", DODO_PRODUCT_AD_MONTH: "a", DODO_PRODUCT_AD_QUARTER: "b", DODO_PRODUCT_AD_YEAR: "c", DODO_PRODUCT_REVIEW: "r" };

const enableAdvertiser = (u: Awaited<ReturnType<typeof signUpCookie>>, accepted: unknown = true) =>
    u.as("/api/advertiser/enable", { method: "POST", body: JSON.stringify({ accepted }) });

test("advertiser permission requires explicit opt-in, persists without an order and leaves Pro intact", async () => {
    expect((await call("/api/advertiser/enable", { method: "POST", body: JSON.stringify({ accepted: true }) })).status).toBe(401);
    const u = await signUpCookie("sync@example.com");
    const other = await signUpCookie("no-ad-permission@example.com");
    const post = (path: string, body: unknown) => u.as(path, { method: "POST", body: JSON.stringify(body) });
    expect((await u.me()).advertiser).toBeNull();
    expect((await u.as("/api/advertiser")).status).toBe(403);
    for (const path of ["/api/advertiser", "/api/advertiser/submit", "/api/advertiser/checkout", "/api/advertiser/confirm"]) {
        expect((await post(path, { kind: "review", details })).status).toBe(403);
    }
    expect((await enableAdvertiser(u, false)).status).toBe(400);
    expect((await enableAdvertiser(u, "true")).status).toBe(400);
    expect((await u.me()).advertiser).toBeNull();
    expect((await enableAdvertiser(u)).status).toBe(200);
    expect((await enableAdvertiser(u)).status).toBe(200);
    expect(await u.me()).toMatchObject({ pro: true, advertiser: { brand: "", orders: {} } });
    expect(await (await u.as("/api/advertiser")).json()).toEqual({ orders: [] });
    expect((await other.me()).advertiser).toBeNull();
});

test("advertiser orders: validated, priced server-side, paid by webhook into preview mode, edited, submitted, then locked", async () => {
    const u = await signUpCookie("brand@example.com");
    const userId = (await u.me()).user.id;
    const post = (path: string, body: unknown) => u.as(path, { method: "POST", body: JSON.stringify(body) });
    const orders = async () => ((await (await u.as("/api/advertiser")).json()) as any).orders as any[];
    expect((await call("/api/advertiser")).status).toBe(401);
    expect((await enableAdvertiser(u)).status).toBe(200);
    const bad = await post("/api/advertiser", { kind: "sponsorship", details: { ...details, logoUrl: "http://acme.test/logo.png", brand: "" }, term: "year" });
    expect(bad.status).toBe(400);
    expect(Object.keys(((await bad.json()) as any).fields).sort()).toEqual(["brand", "logoUrl"]);
    expect((await post("/api/advertiser", { kind: "sponsorship", details, term: "forever" })).status).toBe(400);
    expect((await post("/api/advertiser", { kind: "bogus", details })).status).toBe(400);
    const saved = (await (await post("/api/advertiser", { kind: "sponsorship", details, term: "year", price: 1 })).json()) as any;
    expect(saved.order).toMatchObject({ kind: "sponsorship", brand: "Acme Keys", term: "year", status: "pending_payment" });
    expect([499.75, 1999]).toContain(saved.order.priceUsd);
    const review = (await (await post("/api/advertiser", { kind: "review", details: { ...details, brand: "Acme Pro" } })).json()) as any;
    expect(review.order).toMatchObject({ kind: "review", term: null });
    expect([69.60, 120]).toContain(review.order.priceUsd);
    expect((await u.me()).advertiser.orders).toEqual({ review: "pending_payment", sponsorship: "pending_payment" });
    expect((await post("/api/advertiser/checkout", { kind: "sponsorship" })).status).toBe(503);
    const disabled = await handle(new Request("http://localhost:4321/api/advertiser/checkout", { method: "POST", body: JSON.stringify({ kind: "sponsorship" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", cookie: u.cookie } }), { ...adEnv, ADVERTISER_CHECKOUT_ENABLED: undefined }, auth, client);
    expect(disabled.status).toBe(503);
    expect((await post("/api/advertiser/submit", { kind: "sponsorship" })).status).toBe(409); // not paid yet

    await client.execute({ sql: `update ad_order set checkout_token = 'checkout-test' where user_id = ? and kind = 'sponsorship'`, args: [userId] });
    expect((await post("/api/advertiser", { kind: "sponsorship", details, term: "month" })).status).toBe(409);
    const hook = async (id: string, event: object) => { const body = JSON.stringify(event); return handle(new Request("http://localhost:4321/api/billing/webhook", { method: "POST", body, headers: await sign(id, body) }), env, auth, client); };
    const paid = (kind = "advertiser", order = "sponsorship") => ({ type: "payment.succeeded", data: { payment_id: "pay_1", status: "succeeded", metadata: { user_id: userId, kind, order_kind: order, checkout_token: "checkout-test" } } });
    expect(await (await hook("p0", paid("other"))).json()).toEqual({ result: "ignored" });
    expect(await (await hook("p1", paid())).json()).toEqual({ result: "ignored" }); // sponsorship is not a one-time payment
    const at = Date.now();
    const next = new Date(at + 360 * 86400000).toISOString();
    const sub = { subscription_id: "sub_sponsor", metadata: paid().data.metadata, status: "active", next_billing_date: next, currency: "USD", recurring_pre_tax_amount: adPriceInCents(saved.order.priceUsd), trial_period_days: 0, payment_frequency_count: 1, payment_frequency_interval: "Year" };
    const event = (type: string, time: number, data: object) => ({ type: `subscription.${type}`, timestamp: new Date(time).toISOString(), data });
    expect(await (await hook("ad_wrong", event("active", at - 1, { ...sub, recurring_pre_tax_amount: 1 }))).json()).toEqual({ result: "applied" });
    expect((await orders()).find(o => o.kind === "sponsorship")).toMatchObject({ status: "pending_payment", billingStatus: "terms_mismatch" });
    expect(await (await hook("ad_active", event("active", at, sub))).json()).toEqual({ result: "applied" });
    expect((await orders()).find(o => o.kind === "sponsorship")).toMatchObject({ status: "paid", billingStatus: "active", billingPeriodEnd: next });
    expect((await u.me()).advertiser.orders).toEqual({ review: "pending_payment", sponsorship: "paid" });

    // Preview mode: details editable, plan and price stay.
    const edited = (await (await post("/api/advertiser", { kind: "sponsorship", details: { ...details, description: "Better copy for the ad." }, term: "month" })).json()) as any;
    expect(edited.order).toMatchObject({ description: "Better copy for the ad.", term: "year", status: "paid", priceUsd: saved.order.priceUsd });
    expect((await post("/api/advertiser/submit", { kind: "sponsorship" })).status).toBe(200);
    expect((await orders()).find(o => o.kind === "sponsorship").status).toBe("submitted");
    expect((await post("/api/advertiser", { kind: "sponsorship", details, term: "year" })).status).toBe(409); // locked while in review
    // Admin asks for changes: back to preview mode, editable, resubmittable.
    await client.execute({ sql: `update ad_order set status = 'changes_requested', review_note = 'Logo too small' where user_id = ? and kind = 'sponsorship'`, args: [userId] });
    expect((await orders()).find(o => o.kind === "sponsorship")).toMatchObject({ status: "changes_requested", reviewNote: "Logo too small" });
    expect((await post("/api/advertiser", { kind: "sponsorship", details, term: "year" })).status).toBe(200);
    expect((await post("/api/advertiser/submit", { kind: "sponsorship" })).status).toBe(200);
    const nextRenewal = new Date(at + 720 * 86400000).toISOString();
    const { metadata, ...linkedSubscription } = sub;
    expect(metadata.order_kind).toBe("sponsorship");
    expect(await (await hook("ad_renew", event("renewed", at + 1000, { ...linkedSubscription, next_billing_date: nextRenewal }))).json()).toEqual({ result: "applied" });
    expect(await (await hook("ad_stale", event("expired", at, linkedSubscription))).json()).toEqual({ result: "ignored" });
    expect((await orders()).find(o => o.kind === "sponsorship")).toMatchObject({ status: "submitted", billingStatus: "active", billingPeriodEnd: nextRenewal });
    expect(await (await hook("ad_cancel", event("updated", at + 2000, { ...linkedSubscription, next_billing_date: nextRenewal, cancel_at_next_billing_date: true }))).json()).toEqual({ result: "applied" });
    expect((await orders()).find(o => o.kind === "sponsorship")).toMatchObject({ status: "submitted", cancelAtPeriodEnd: true });
    const { confirmSubscription } = await import("./dodo");
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => Response.json(sub)) as unknown as typeof fetch;
    try {
        expect(await confirmSubscription(client, adEnv, userId, sub.subscription_id)).toBe("ignored");
    } finally { globalThis.fetch = realFetch; }
    expect((await u.me()).pro).toBe(false); // advertiser is not Pro
});

test("a product without the expected promo discount cannot open checkout", async () => {
    const u = await signUpCookie("missing-deal@example.com");
    expect((await enableAdvertiser(u)).status).toBe(200);
    const userId = (await u.me()).user.id;
    await u.as("/api/advertiser", { method: "POST", body: JSON.stringify({ kind: "review", details }) });
    await client.execute({ sql: `update ad_order set deal = 1, price_usd = 69 where user_id = ? and kind = 'review'`, args: [userId] });
    const stale = await handle(new Request("http://localhost:4321/api/advertiser/checkout", { method: "POST", body: JSON.stringify({ kind: "review" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", cookie: u.cookie } }), adEnv, auth, client);
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ error: expect.stringContaining("Your saved price is out of date") });
    await client.execute({ sql: `update ad_order set price_usd = 69.60 where user_id = ? and kind = 'review'`, args: [userId] });
    const { createAdCheckout } = await import("./advertiser");
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
        if (url.endsWith("/products/r")) return Response.json({ product_id: "r", is_recurring: false, price: { type: "one_time_price", currency: "USD", price: 12000 } });
        if (url.endsWith("/checkouts/preview")) return Response.json({ currency: "USD", current_breakup: { subtotal: 12000, discount: 0 } });
        throw new Error("A checkout session must not be created");
    }) as unknown as typeof fetch;
    try {
        await expect(createAdCheckout(adEnv, client, { id: userId, email: "missing-deal@example.com" }, "review", "http://localhost:4321/advertise/")).rejects.toThrow("The Dodo checkout price does not match the price shown on NinjaType.");
        const row = await client.execute({ sql: `select checkout_token from ad_order where user_id = ?`, args: [userId] });
        expect(row.rows[0].checkout_token).toBeNull();
    } finally { globalThis.fetch = fetchBefore; }
});

test("advertiser checkout locks the order, reuses the session and binds the payment token", async () => {
    const u = await signUpCookie("checkout@example.com");
    expect((await enableAdvertiser(u)).status).toBe(200);
    const userId = (await u.me()).user.id;
    await u.as("/api/advertiser", { method: "POST", body: JSON.stringify({ kind: "review", details }) });
    const realFetch = globalThis.fetch;
    let calls = 0;
    let sent: any;
    await client.execute({ sql: `update ad_order set deal = 1, price_usd = 69.60 where user_id = ? and kind = 'review'`, args: [userId] });
    let wrongPrice = true;
    globalThis.fetch = (async (url: unknown, init: RequestInit) => {
        if (String(url).endsWith("/products/r")) return Response.json({ product_id: "r", is_recurring: false, price: { type: "one_time_price", currency: "USD", price: 12000, discount_bps: 4250 } });
        if (String(url).endsWith("/checkouts/preview")) return Response.json({ currency: "USD", current_breakup: { subtotal: 12000, discount: wrongPrice ? 5100 : 5040 }, recurring_breakup: null });
        calls++; sent = JSON.parse(String(init.body)); return Response.json({ checkout_url: "https://checkout.example/test" });
    }) as unknown as typeof fetch;
    const checkout = () => handle(new Request("http://localhost:4321/api/advertiser/checkout", { method: "POST", body: JSON.stringify({ kind: "review" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", cookie: u.cookie } }), adEnv, auth, client);
    try {
        expect((await checkout()).status).toBe(503);
        expect(calls).toBe(0);
        wrongPrice = false;
        expect(await (await checkout()).json()).toEqual({ url: "https://checkout.example/test" });
        expect(await (await checkout()).json()).toEqual({ url: "https://checkout.example/test" });
        expect(calls).toBe(1);
        expect(sent.return_url).toContain("ad_kind=review");
        expect(sent.metadata.checkout_token).toBeTruthy();
        expect((await u.as("/api/advertiser", { method: "POST", body: JSON.stringify({ kind: "review", details }) })).status).toBe(409);
        const { markOrderPaid } = await import("./advertiser");
        expect(await markOrderPaid(client, userId, "review", "pay_old", "wrong-token")).toBe("ignored");
        expect(await markOrderPaid(client, userId, "review", "pay_new", sent.metadata.checkout_token)).toBe("applied");
    } finally { globalThis.fetch = realFetch; }
});

test("sponsorship checkout verifies billing cadence and the discounted renewal amount", async () => {
    const u = await signUpCookie("renewal-checkout@example.com");
    expect((await enableAdvertiser(u)).status).toBe(200);
    const userId = (await u.me()).user.id;
    await u.as("/api/advertiser", { method: "POST", body: JSON.stringify({ kind: "sponsorship", term: "quarter", details }) });
    await client.execute({ sql: `update ad_order set deal = 1, price_usd = 199.47 where user_id = ? and kind = 'sponsorship'`, args: [userId] });
    const { createAdCheckout } = await import("./advertiser");
    const checkout = () => createAdCheckout(adEnv, client, { id: userId, email: "renewal-checkout@example.com" }, "sponsorship", "http://localhost:4321/advertise/");
    const fetchBefore = globalThis.fetch;
    let months = 1, renewalDiscount = 0, sessionCount = 0;
    globalThis.fetch = (async (url: string) => {
        if (url.endsWith("/products/b")) return Response.json({ product_id: "b", is_recurring: true, price: {
            type: "recurring_price", currency: "USD", price: 59900, payment_frequency_interval: "Month", payment_frequency_count: months,
            trial_period_days: 0, subscription_period_interval: "Year", subscription_period_count: 20,
        } });
        if (url.endsWith("/checkouts/preview")) return Response.json({ currency: "USD", current_breakup: { subtotal: 59900, discount: 39953 }, recurring_breakup: { subtotal: 59900, discount: renewalDiscount } });
        sessionCount++;
        return Response.json({ checkout_url: "https://checkout.example/test" });
    }) as unknown as typeof fetch;
    try {
        await expect(checkout()).rejects.toThrow("does not match the advertised billing schedule");
        months = 3;
        await expect(checkout()).rejects.toThrow("does not match the price shown on NinjaType");
        expect(sessionCount).toBe(0);
        renewalDiscount = 39953;
        expect(await checkout()).toBe("https://checkout.example/test");
        expect(sessionCount).toBe(1);
    } finally { globalThis.fetch = fetchBefore; }
});


test("repeat blog purchases preserve earlier reviews and isolate order actions", async () => {
    const buyer = await signUpCookie("repeat-reviews@example.com");
    const other = await signUpCookie("repeat-other@example.com");
    await enableAdvertiser(buyer);
    await enableAdvertiser(other);
    const userId = (await buyer.me()).user.id;
    const post = (u: typeof buyer, path: string, body: object) => u.as(path, { method: "POST", body: JSON.stringify({ kind: "review", ...body }) });
    const save = async (brand: string) => (await (await post(buyer, "/api/advertiser", { details: { ...details, brand } })).json() as { order: { id: string; status: string } }).order;
    const settle = async (id: string, token: string) => {
        await client.execute({ sql: `update ad_order set checkout_token = ? where user_id = ? and order_id = ?`, args: [token, userId, id] });
        const { markOrderPaid } = await import("./advertiser");
        expect(await markOrderPaid(client, userId, "review", `pay_${token}`, token)).toBe("applied");
    };

    const first = await save("First product");
    await settle(first.id, "first");
    expect((await post(buyer, "/api/advertiser/submit", { orderId: first.id })).status).toBe(200);
    const second = await save("Second product");
    expect(second.id).not.toBe(first.id);
    expect(second.status).toBe("pending_payment");
    expect((await save("Second draft")).id).toBe(second.id);
    expect((await post(other, "/api/advertiser", { orderId: second.id, details })).status).toBe(404);
    expect((await post(other, "/api/advertiser/submit", { orderId: second.id })).status).toBe(404);
    expect((await post(buyer, "/api/advertiser", { orderId: first.id, details })).status).toBe(409);
    await settle(second.id, "second");
    const { orders } = await (await buyer.as("/api/advertiser")).json() as { orders: unknown[] };
    expect(orders).toHaveLength(2);
    expect(orders).toContainEqual(expect.objectContaining({ id: first.id, brand: "First product", status: "submitted" }));
    expect(orders).toContainEqual(expect.objectContaining({ id: second.id, brand: "Second draft", status: "paid" }));
});

test("advertiser confirm: only a succeeded payment that carries this user's advertiser metadata", async () => {
    const u = await signUpCookie("brand2@example.com");
    expect((await enableAdvertiser(u)).status).toBe(200);
    const userId = (await u.me()).user.id;
    await u.as("/api/advertiser", { method: "POST", body: JSON.stringify({ kind: "review", details }) });
    await client.execute({ sql: `update ad_order set checkout_token = 'review-token' where user_id = ? and kind = 'review'`, args: [userId] });
    const realFetch = globalThis.fetch;
    const answer = (body: object) => { globalThis.fetch = (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch; };
    const confirm = () => handle(new Request("http://localhost:4321/api/advertiser/confirm", { method: "POST", body: JSON.stringify({ paymentId: "pay_x" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", cookie: u.cookie } }), adEnv, auth, client).then(r => r.json());
    const meta = (user_id: string) => ({ user_id, kind: "advertiser", order_kind: "review", checkout_token: "review-token" });
    try {
        answer({ status: "failed", metadata: meta(userId) });
        expect(await confirm()).toEqual({ result: "ignored" });
        answer({ status: "succeeded", metadata: meta("someone-else") });
        expect(await confirm()).toEqual({ result: "ignored" });
        answer({ status: "succeeded", metadata: meta(userId) });
        expect(await confirm()).toEqual({ result: "applied" });
        expect((await u.me()).advertiser.orders).toEqual({ review: "paid" });
    } finally { globalThis.fetch = realFetch; }
});

test("sign-up captcha is enabled only when both Turnstile keys are set", async () => {
    const { signupCaptchaSiteKey } = await import("./auth");
    expect(signupCaptchaSiteKey({})).toBeNull();
    expect(signupCaptchaSiteKey({ TURNSTILE_SITE_KEY: "site" })).toBeNull();
    expect(signupCaptchaSiteKey({ TURNSTILE_SECRET_KEY: "secret" })).toBeNull();
    expect(signupCaptchaSiteKey({ TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" })).toBe("site");
});

test("/api/auth-config is served by the handler, not Better Auth", async () => {
    const withKeys = { ...env, TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" };
    for (const path of ["/api/auth-config", "/api/auth-config/"]) {
        const res = await handle(new Request(`http://localhost:4321${path}`), withKeys, createAuth(withKeys, client), client);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ signupCaptchaSiteKey: "1x00000000000000000000AA", emailVerification: false, gates: { material: true, learn: true } });
    }
});

describe("email verification and password reset (Resend configured)", () => {
    const mailEnv: Env = { ...env, RESEND_API_KEY: "re_test" };
    const sent: AuthEmail[] = [];
    let mailAuth: ReturnType<typeof createAuth>;
    const req = (path: string, init: RequestInit = {}, cookie = "") => handle(new Request(path.startsWith("http") ? path : `http://localhost:4321${path}`, { ...init, headers: { origin: "http://localhost:4321", "content-type": "application/json", "cf-connecting-ip": `10.1.0.${++ipCounter}`, ...(cookie ? { cookie } : {}) } }), mailEnv, mailAuth, client);
    const post = (path: string, body: unknown) => req(path, { method: "POST", body: JSON.stringify(body) });
    const linkIn = (mail: AuthEmail | undefined) => /https?:\/\/\S+?(?=\s|$)/.exec(mail?.text ?? "")?.[0] ?? "";
    const cookieOf = (res: Response) => (res.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
    beforeAll(() => { mailAuth = createAuth(mailEnv, client, { sendEmail: async m => { sent.push(m); } }); });

    test("auth-config reports email verification", async () => {
        expect(await (await req("/api/auth-config")).json()).toEqual({ signupCaptchaSiteKey: null, emailVerification: true, gates: { material: true, learn: true } });
    });

    test("sign-up sends a confirmation link and gives no session until it is opened", async () => {
        sent.length = 0;
        const up = await post("/api/auth/sign-up/email", { email: "verify@example.com", password: "correct horse battery", name: "Ver", callbackURL: "/account/?verified=1" });
        expect(up.status).toBe(200);
        expect(((await up.json()) as { token: string | null }).token).toBeNull();
        expect(cookieOf(up)).not.toContain("session_token");
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({ to: "verify@example.com", subject: "Confirm your NinjaType email" });
        const link = linkIn(sent[0]);
        expect(link).toStartWith("http://localhost:4321/api/auth/verify-email?token=");

        const blocked = await post("/api/auth/sign-in/email", { email: "verify@example.com", password: "correct horse battery" });
        expect(blocked.status).toBe(403);
        expect(((await blocked.json()) as { code: string }).code).toBe("EMAIL_NOT_VERIFIED");
        expect(sent).toHaveLength(1); // sign-in has no captcha, so it never sends mail

        const opened = await req(link, { redirect: "manual" });
        expect(opened.status).toBe(302);
        expect(opened.headers.get("location")).toBe("/account/?verified=1");
        const me = await (await req("/api/me", {}, cookieOf(opened))).json() as { user: { email: string } };
        expect(me.user.email).toBe("verify@example.com");
        expect((await post("/api/auth/sign-in/email", { email: "verify@example.com", password: "correct horse battery" })).status).toBe(200);
    });

    test("a bad confirmation link returns to the callback with an error", async () => {
        const res = await req("/api/auth/verify-email?token=nope&callbackURL=%2Faccount%2F%3Fverified%3D1", { redirect: "manual" });
        expect(res.headers.get("location")).toBe("/account/?verified=1&error=INVALID_TOKEN");
    });

    test("signing up again with a taken email does not reveal the account", async () => {
        const again = await post("/api/auth/sign-up/email", { email: "verify@example.com", password: "another long password", name: "Other" });
        expect(again.status).toBe(200);
    });

    test("verification can be resent for unconfirmed addresses only", async () => {
        await post("/api/auth/sign-up/email", { email: "resend@example.com", password: "correct horse battery", name: "Re" });
        sent.length = 0;
        expect((await post("/api/auth/send-verification-email", { email: "resend@example.com", callbackURL: "/account/?verified=1" })).status).toBe(200);
        expect((await post("/api/auth/send-verification-email", { email: "verify@example.com" })).status).toBe(200); // already confirmed
        expect((await post("/api/auth/send-verification-email", { email: "nobody@example.com" })).status).toBe(200);
        expect(sent.map(m => m.to)).toEqual(["resend@example.com"]);
    });

    test("password reset: generic response, one-time link, new password works and old one does not", async () => {
        sent.length = 0;
        expect((await post("/api/auth/request-password-reset", { email: "nobody@example.com", redirectTo: "/account/?mode=reset" })).status).toBe(200);
        expect(sent).toHaveLength(0);
        expect((await post("/api/auth/request-password-reset", { email: "verify@example.com", redirectTo: "/account/?mode=reset" })).status).toBe(200);
        expect(sent).toHaveLength(1);
        expect(sent[0]!.subject).toBe("Reset your NinjaType password");
        const opened = await req(linkIn(sent[0]), { redirect: "manual" });
        const location = new URL(opened.headers.get("location")!, "http://localhost:4321");
        expect(location.pathname).toBe("/account/");
        expect(location.searchParams.get("mode")).toBe("reset");
        const token = location.searchParams.get("token")!;
        expect(token).toBeTruthy();
        expect((await post("/api/auth/reset-password", { newPassword: "short", token })).status).toBe(400);
        expect((await post("/api/auth/reset-password", { newPassword: "brand new password", token })).status).toBe(200);
        expect((await post("/api/auth/reset-password", { newPassword: "another new password", token })).status).toBe(400);
        expect((await post("/api/auth/sign-in/email", { email: "verify@example.com", password: "correct horse battery" })).status).toBe(401);
        expect((await post("/api/auth/sign-in/email", { email: "verify@example.com", password: "brand new password" })).status).toBe(200);
    });

    test("email-sending routes allow 5 requests per IP per 15 minutes", async () => {
        const fromIp = () => handle(new Request("http://localhost:4321/api/auth/request-password-reset", { method: "POST", body: JSON.stringify({ email: "nobody@example.com" }), headers: { origin: "http://localhost:4321", "content-type": "application/json", "cf-connecting-ip": "10.3.0.1" } }), mailEnv, mailAuth, client);
        const statuses = [];
        for (let i = 0; i < 6; i++) statuses.push((await fromIp()).status);
        expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    });

    test("with Turnstile on, sign-up, reset requests and resends all need a token; sign-in does not", async () => {
        const keyed: Env = { ...mailEnv, TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" };
        const keyedAuth = createAuth(keyed, client, { sendEmail: async () => {} });
        const send = (path: string, body: unknown) => handle(new Request(`http://localhost:4321${path}`, { method: "POST", body: JSON.stringify(body), headers: { origin: "http://localhost:4321", "content-type": "application/json", "cf-connecting-ip": `10.2.0.${++ipCounter}` } }), keyed, keyedAuth, client);
        for (const [path, body] of [
            ["/api/auth/sign-up/email", { email: "bot@example.com", password: "correct horse battery", name: "Bot" }],
            ["/api/auth/request-password-reset", { email: "verify@example.com" }],
            ["/api/auth/send-verification-email", { email: "resend@example.com" }],
        ] as const) {
            const res = await send(path, body);
            expect(res.status).toBe(400);
            expect(((await res.json()) as { code: string }).code).toBe("MISSING_RESPONSE");
        }
        expect((await send("/api/auth/sign-in/email", { email: "verify@example.com", password: "brand new password" })).status).toBe(200);
    });
});

test("deployed environments refuse to run without Resend", async () => {
    const res = await handleRequest(new Request("https://www.ninjatype.com/api/me"), { ...env, BETTER_AUTH_URL: "https://www.ninjatype.com", ALLOWED_ORIGINS: "https://www.ninjatype.com" });
    expect(res.status).toBe(503);
    expect(((await res.json()) as { missing: string[] }).missing).toEqual(["RESEND_API_KEY"]);
});

test("Resend sender posts one email with an idempotency key and retries once on server errors", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    let status = 500;
    const fake = (async (url: string, init: RequestInit) => { calls.push({ url, init }); const r = new Response("{}", { status }); status = 200; return r; }) as unknown as typeof fetch;
    await resendSender({ RESEND_API_KEY: "re_x" }, fake)(verificationEmail("a@example.com", "A <b>", "https://www.ninjatype.com/api/auth/verify-email?token=t&callbackURL=%2F"));
    expect(calls).toHaveLength(2);
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer re_x");
    expect(headers["Idempotency-Key"]).toBe((calls[1]!.init.headers as Record<string, string>)["Idempotency-Key"]);
    const body = JSON.parse(calls[0]!.init.body as string);
    expect(body).toMatchObject({ from: "NinjaType <account@ninjatype.com>", to: ["a@example.com"], subject: "Confirm your NinjaType email" });
    expect(body.html).toContain("A &lt;b&gt;");
    expect(body.html).toContain("token=t&amp;callbackURL=%2F");
    status = 422;
    await expect(resendSender({ RESEND_API_KEY: "re_x" }, fake)(resetPasswordEmail("a@example.com", "A", "https://x/"))).rejects.toThrow(/422/);
});
