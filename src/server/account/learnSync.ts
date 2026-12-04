import type { Client } from "@libsql/client";
import { FREE_HISTORY_DAYS } from "../../lib/learn/historyWindow";
import { cleanDoc, MAX_LEARN_DOC_BYTES, mergeLearnDocs, type LearnDoc } from "../../lib/learnSync";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const DAY_MS = 86_400_000;
export interface LearnAccess { pro: boolean; now?: number }

/** Free accounts download the last 28 days of attempts. Progress (stars, bests, key stats) is never windowed, and the stored copy is untouched. */
const visibleDoc = (doc: LearnDoc, access: LearnAccess): LearnDoc => {
    if (access.pro) return doc;
    const cutoff = (access.now ?? Date.now()) - FREE_HISTORY_DAYS * DAY_MS;
    return { progress: doc.progress, attempts: doc.attempts.filter(a => a.at >= cutoff) };
};

async function stored(client: Client, userId: string): Promise<LearnDoc> {
    const result = await client.execute({ sql: `select data from synced_learn where user_id = ?`, args: [userId] });
    const row = result.rows[0];
    if (!row) return { progress: {}, attempts: [] };
    try { return cleanDoc(JSON.parse(String(row.data))); } catch { return { progress: {}, attempts: [] }; }
}

/** One merged document per user, capped at MAX_LEARN_DOC_BYTES and 300 attempts (newest kept). POST merges the device's copy into the stored one and returns the result, so concurrent devices never lose stars. */
export async function handleLearnSync(request: Request, client: Client, userId: string, access: LearnAccess = { pro: true }): Promise<Response> {
    if (request.method === "GET") return json({ doc: visibleDoc(await stored(client, userId), access) });
    if (request.method === "DELETE") {
        await client.execute({ sql: `delete from synced_learn where user_id = ?`, args: [userId] });
        return json({ ok: true });
    }
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const raw = await request.text();
    if (raw.length > MAX_LEARN_DOC_BYTES) return json({ error: "Lesson data too large" }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: "Invalid body" }, 400); }
    const merged = mergeLearnDocs(await stored(client, userId), cleanDoc(body));
    const data = JSON.stringify(merged);
    if (data.length > MAX_LEARN_DOC_BYTES) return json({ error: "Lesson data too large" }, 413);
    await client.execute({
        sql: `insert into synced_learn (user_id, data, updated_at) values (?, ?, ?) on conflict(user_id) do update set data = excluded.data, updated_at = excluded.updated_at`,
        args: [userId, data, Date.now()],
    });
    return json({ doc: visibleDoc(merged, access) });
}
