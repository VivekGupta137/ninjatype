/** Pure helpers for the email worker (validation + status mapping); no I/O so they are unit-testable. */
export const DOMAIN = "ninjatype.com";
export const MAX_BATCH = 100;
export const MAX_RECIPIENTS = 50;
/** Resend accepts scheduled_at up to 30 days ahead; stay safely inside that. */
export const RESEND_WINDOW_MS = 29 * 24 * 3600 * 1000;
/** Mails scheduled less than this far ahead are sent immediately. */
const IMMEDIATE_MS = 60 * 1000;

export type Status = "scheduled" | "sent" | "failed" | "canceled";
export interface EmailInput { from?: unknown; fromName?: unknown; to?: unknown; bcc?: unknown; replyTo?: unknown; subject?: unknown; body?: unknown; format?: unknown; scheduledAt?: unknown }
export interface EmailDraft { from: string; fromName: string | null; to: string[]; bcc: string[]; replyTo: string | null; subject: string; body: string; format: "text" | "html"; scheduledAt: number | null }

const ADDRESS = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const LOCAL = /^[a-z0-9][a-z0-9._+-]{0,63}$/;

export const isAddress = (v: string) => v.length <= 254 && ADDRESS.test(v);

/** The sender must be <local>@ninjatype.com. */
export function isOwnSender(v: string): boolean {
    const [local, domain, ...rest] = v.toLowerCase().split("@");
    return rest.length === 0 && domain === DOMAIN && LOCAL.test(local ?? "");
}

export function parseRecipients(v: unknown): string[] {
    const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,;]+/) : [];
    return [...new Set(list.map(x => String(x).trim()).filter(Boolean))];
}

export function validateEmail(input: EmailInput, now: number): { ok: true; value: EmailDraft } | { ok: false; error: string } {
    const from = String(input.from ?? "").trim().toLowerCase();
    if (!isOwnSender(from)) return { ok: false, error: `From must be an address @${DOMAIN}.` };
    const to = parseRecipients(input.to);
    if (!to.length) return { ok: false, error: "Add at least one recipient." };
    const bcc = parseRecipients(input.bcc);
    if (new Set([...to, ...bcc]).size > MAX_RECIPIENTS || to.length + bcc.length > MAX_RECIPIENTS) return { ok: false, error: `At most ${MAX_RECIPIENTS} recipients (To + Bcc) per email.` };
    const bad = [...to, ...bcc].find(a => !isAddress(a));
    if (bad) return { ok: false, error: `Invalid recipient: ${bad}` };
    const subject = String(input.subject ?? "").trim();
    if (!subject || subject.length > 300 || /[\r\n]/.test(subject)) return { ok: false, error: "Subject is required (single line, max 300 characters)." };
    const body = String(input.body ?? "");
    if (!body.trim() || body.length > 200_000) return { ok: false, error: "Body is required (max 200,000 characters)." };
    const replyTo = String(input.replyTo ?? "").trim() || null;
    if (replyTo && !isAddress(replyTo)) return { ok: false, error: "Invalid reply-to address." };
    const fromName = String(input.fromName ?? "").trim().replace(/[\r\n<>"]/g, "").slice(0, 80) || null;
    let scheduledAt: number | null = null;
    if (input.scheduledAt !== undefined && input.scheduledAt !== null && input.scheduledAt !== "") {
        scheduledAt = typeof input.scheduledAt === "number" ? input.scheduledAt : Date.parse(String(input.scheduledAt));
        if (!Number.isFinite(scheduledAt)) return { ok: false, error: "Invalid schedule time." };
        if (scheduledAt < now + IMMEDIATE_MS) scheduledAt = null; // in the past or imminent: send now
        else if (scheduledAt > now + RESEND_WINDOW_MS) return { ok: false, error: "Resend can only schedule up to 30 days ahead." };
    }
    return { ok: true, value: { from, fromName, to, bcc, replyTo, subject, body, format: input.format === "html" ? "html" : "text", scheduledAt } };
}

/** scheduled_at for the Resend payload; omitted when the mail should go out now. */
export const resendSchedule = (scheduledAt: number | null, now: number) => scheduledAt !== null && scheduledAt >= now + IMMEDIATE_MS ? new Date(scheduledAt).toISOString() : undefined;

/** Map Resend's `last_event` to our status; undefined = still waiting. */
export function statusFromEvent(event: string | null | undefined): Status | undefined {
    switch (event) {
        case "sent": case "delivered": case "delivery_delayed": case "opened": case "clicked": case "complained": return "sent";
        case "bounced": case "failed": case "suppressed": return "failed";
        case "canceled": return "canceled";
        case "scheduled": return "scheduled";
        default: return undefined;
    }
}

export const fromHeader = (from: string, name: string | null) => name ? `${name} <${from}>` : from;

export function tokenMatches(given: string, expected: string): boolean {
    if (!expected || given.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
}
