import { adPriceInCents } from "../../lib/adPlans";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "./auth";
import { handle } from "./handler";
import type { Env } from "./env";

const env: Env = {
    TURSO_DATABASE_URL: "file::memory:",
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
    BETTER_AUTH_URL: "http://localhost:4321",
    ALLOWED_ORIGINS: "http://localhost:4321",
    PRO_GRANT_EMAILS: "sync@example.com",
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
});
afterAll(() => client.close());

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

test("free users cannot sync (402)", async () => {
    const u = await signUpCookie("free@example.com");
    expect(await u.me()).toMatchObject({ pro: false, source: null });
    expect((await u.as("/api/sync?since=0")).status).toBe(402);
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

test("lesson sync: Pro only, merges best-of per level and never double counts key stats", async () => {
    expect((await call("/api/learn-sync")).status).toBe(401);
    const free = await signUpCookie("learn-free@example.com");
    expect((await free.as("/api/learn-sync")).status).toBe(402);
    const pro = await signUpCookie("sync@example.com");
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
        expect(await res.json()).toEqual({ signupCaptchaSiteKey: "1x00000000000000000000AA" });
    }
});
