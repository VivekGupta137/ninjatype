import type { Client } from "@libsql/client";
import { cleanDoc, MAX_LEARN_DOC_BYTES, mergeLearnDocs, type LearnDoc } from "../../lib/learnSync";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function stored(client: Client, userId: string): Promise<LearnDoc> {
    const result = await client.execute({ sql: `select data from synced_learn where user_id = ?`, args: [userId] });
    const row = result.rows[0];
    if (!row) return { progress: {}, attempts: [] };
    try { return cleanDoc(JSON.parse(String(row.data))); } catch { return { progress: {}, attempts: [] }; }
}

/** One merged document per user. POST merges the device's copy into the stored one and returns the result, so concurrent devices never lose stars. */
export async function handleLearnSync(request: Request, client: Client, userId: string): Promise<Response> {
    if (request.method === "GET") return json({ doc: await stored(client, userId) });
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
    return json({ doc: merged });
}
