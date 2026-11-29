/** Parse structured JSON (an array, or `{ "emails": [...] }`) into /email/ drafts. */
export interface ImportedDraft { from: string; fromName: string; to: string; bcc: string; replyTo: string; subject: string; body: string; format: "text" | "html"; scheduledAt: string }

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** ISO timestamp -> the `datetime-local` input value in the viewer's local time ("" if empty/invalid). */
export function toLocalInput(v: unknown): string {
    if (typeof v !== "string" && typeof v !== "number") return "";
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "";
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function parseEmailImport(text: string, max = 100): { ok: true; drafts: ImportedDraft[] } | { ok: false; error: string } {
    let data: unknown;
    try { data = JSON.parse(text); } catch { return { ok: false, error: "Not valid JSON." }; }
    const list = Array.isArray(data) ? data : (data as { emails?: unknown } | null)?.emails;
    if (!Array.isArray(list) || !list.length) return { ok: false, error: 'Expected a non-empty array, or { "emails": [...] }.' };
    if (list.length > max) return { ok: false, error: `At most ${max} emails per import.` };
    const drafts: ImportedDraft[] = [];
    for (const [i, raw] of list.entries()) {
        const e = (raw ?? {}) as Record<string, unknown>;
        const to = Array.isArray(e.to) ? e.to.map(String).join(", ") : str(e.to);
        const bcc = Array.isArray(e.bcc) ? e.bcc.map(String).join(", ") : str(e.bcc);
        const from = str(e.from).trim();
        if (!from || !to.trim() || !str(e.subject).trim() || !str(e.body).trim()) return { ok: false, error: `Email ${i + 1}: from, to, subject and body are required.` };
        drafts.push({ from, fromName: str(e.fromName), to, bcc, replyTo: str(e.replyTo), subject: str(e.subject), body: str(e.body), format: e.format === "html" ? "html" : "text", scheduledAt: toLocalInput(e.scheduledAt) });
    }
    return { ok: true, drafts };
}
