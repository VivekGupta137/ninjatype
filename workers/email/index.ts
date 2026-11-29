import { MAX_BATCH, fromHeader, resendSchedule, statusFromEvent, tokenMatches, validateEmail, type Status } from "./lib";

/** Stateless: Resend holds every email (scheduling, status, cancel). No database or cron. */
export interface Env {
    RESEND_API_KEY: string;
    /** Shared secret typed into the /email/ page. */
    EMAIL_ADMIN_TOKEN: string;
}

const RESEND = "https://api.resend.com";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

async function resend(env: Env, path: string, init: RequestInit & { idempotencyKey?: string } = {}) {
    const { idempotencyKey, ...rest } = init;
    const res = await fetch(RESEND + path, { ...rest, headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) } });
    const data = await res.json().catch(() => ({})) as { id?: string; message?: string; data?: Record<string, unknown>[] };
    return { ok: res.ok, status: res.status, data };
}

/** Send one email, retrying once. The shared idempotency key means a retry can never double-send. */
async function sendOne(env: Env, d: Extract<ReturnType<typeof validateEmail>, { ok: true }>["value"], now: number) {
    const key = crypto.randomUUID();
    const at = resendSchedule(d.scheduledAt, now);
    const payload = { from: fromHeader(d.from, d.fromName), to: d.to, ...(d.bcc.length ? { bcc: d.bcc } : {}), subject: d.subject, [d.format]: d.body, ...(d.replyTo ? { reply_to: d.replyTo } : {}), ...(at ? { scheduled_at: at } : {}) };
    let error = "";
    for (let attempt = 0; attempt < 2; attempt++) {
        const res = await resend(env, "/emails", { method: "POST", body: JSON.stringify(payload), idempotencyKey: key }).catch(e => ({ ok: false, status: 0, data: { id: undefined, message: String(e) } }));
        if (res.ok && res.data.id) return { id: res.data.id, status: (at ? "scheduled" : "sent") as Status };
        error = `${res.status}: ${res.data.message ?? "send failed"}`;
        if (res.status >= 400 && res.status < 500 && res.status !== 429) break; // retrying a validation error cannot help
    }
    return { id: null, status: "failed" as Status, error };
}

async function handle(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/(.)\/$/, "$1");
    const given = /^Bearer (.+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
    if (!tokenMatches(given, env.EMAIL_ADMIN_TOKEN ?? "")) return json({ error: "Unauthorized" }, 401);

    if (path === "/api/email/list" && request.method === "GET") {
        const res = await resend(env, "/emails?limit=100");
        if (!res.ok) return json({ error: res.data.message ?? "Could not load emails." }, 502);
        return json({ emails: (res.data.data ?? []).map(e => ({
            id: e.id, from_addr: e.from, to_addr: e.to, subject: e.subject, error: null,
            scheduled_at: e.scheduled_at ? Date.parse(String(e.scheduled_at)) : null, created_at: Date.parse(String(e.created_at)),
            status: statusFromEvent(e.last_event as string) ?? "sent",
        })) });
    }
    if (path === "/api/email/send" && request.method === "POST") {
        const body = await request.json().catch(() => null) as { emails?: unknown } | null;
        const list = Array.isArray(body?.emails) ? body.emails : null;
        if (!list?.length || list.length > MAX_BATCH) return json({ error: `Send 1-${MAX_BATCH} emails per request.` }, 400);
        const now = Date.now();
        const drafts = [];
        for (const [i, item] of list.entries()) {
            const v = validateEmail(item ?? {}, now);
            if (!v.ok) return json({ error: `Email ${i + 1}: ${v.error}` }, 400);
            drafts.push(v.value);
        }
        const results = [];
        for (const d of drafts) results.push(await sendOne(env, d, now));
        return json({ results });
    }
    if (path === "/api/email/cancel" && request.method === "POST") {
        const { id } = await request.json().catch(() => ({})) as { id?: string };
        if (!id || !/^[\w-]+$/.test(id)) return json({ error: "Bad id" }, 400);
        const res = await resend(env, `/emails/${id}/cancel`, { method: "POST" });
        if (!res.ok) return json({ error: res.data.message ?? "Resend could not cancel it (already sent?)." }, 409);
        return json({ id, status: "canceled" });
    }
    return json({ error: "Not found" }, 404);
}

export default { fetch: (request: Request, env: Env) => handle(request, env).catch(e => json({ error: e instanceof Error ? e.message : "Server error" }, 500)) };
