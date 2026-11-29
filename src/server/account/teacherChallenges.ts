import type { Client, InValue, Row } from "@libsql/client";
import { cleanMaterialText } from "../../lib/customMaterial";
import { TEACHER_LIMITS, type Challenge, type ChallengeDetail, type ChallengeInput, type ChallengeKind, type ChallengePayload, type ChallengeResultRow, type ChallengeStatus, type StudentChallenge } from "../../lib/teacher/types";
import type { TeacherCtx, TeacherRoute } from "./teacherRoutes";

/** Teacher challenge CRUD/detail, student challenge list, and result derivation. */
export const MAX_ACTIVE_CHALLENGES = 100;
const MAX_INSTRUCTIONS = 1000;
const DICTIONARY = /^[a-z0-9][a-z0-9-]{0,39}$/;
const KINDS: ChallengeKind[] = ["text", "words", "time"];
const STATUSES: ChallengeStatus[] = ["draft", "active", "closed"];

class Invalid extends Error {}
const invalid = (message: string): never => { throw new Invalid(message); };

const placeholders = (n: number) => Array.from({ length: n }, () => "?").join(",");
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function parsePayload(kind: ChallengeKind, raw: unknown): ChallengePayload {
    const p = raw && typeof raw === "object" ? raw as Record<string, unknown> : invalid("payload is required");
    if (kind === "text") {
        const text = typeof p.text === "string" ? cleanMaterialText(p.text).text : "";
        if (!text || text.length > TEACHER_LIMITS.challengeTextMax) invalid(`text must be 1 to ${TEACHER_LIMITS.challengeTextMax} typeable characters`);
        return { text };
    }
    if (typeof p.dictionary !== "string" || !DICTIONARY.test(p.dictionary)) invalid("dictionary is invalid");
    const dictionary = p.dictionary as string;
    if (kind === "words") {
        if (!Number.isInteger(p.wordCount) || (p.wordCount as number) < 5 || (p.wordCount as number) > 500) invalid("wordCount must be 5 to 500");
        return { dictionary, wordCount: p.wordCount as number };
    }
    if (!Number.isInteger(p.seconds) || (p.seconds as number) < 15 || (p.seconds as number) > 600) invalid("seconds must be 15 to 600");
    return { dictionary, seconds: p.seconds as number };
}

function parseTarget(v: unknown, max: number, name: string): number | null {
    if (v === null || v === undefined) return null;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > max) return invalid(`${name} must be 1 to ${max}`);
    return Math.round(v);
}

/** Validates a full ChallengeInput (without target link ownership, which needs the database). */
export function parseChallengeInput(raw: unknown, now: number): ChallengeInput {
    if (!raw || typeof raw !== "object") return invalid("Expected a JSON object");
    const b = raw as Record<string, unknown>;
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title || title.length > TEACHER_LIMITS.challengeTitleMax) invalid(`title must be 1 to ${TEACHER_LIMITS.challengeTitleMax} characters`);
    const instructions = b.instructions === undefined || b.instructions === null ? "" : typeof b.instructions === "string" ? b.instructions.trim() : invalid("instructions must be text");
    if (instructions.length > MAX_INSTRUCTIONS) invalid(`instructions must be at most ${MAX_INSTRUCTIONS} characters`);
    if (!KINDS.includes(b.kind as ChallengeKind)) invalid("kind is invalid");
    const kind = b.kind as ChallengeKind;
    const dueAt = b.dueAt === null || b.dueAt === undefined ? null : b.dueAt;
    if (dueAt !== null && (typeof dueAt !== "number" || !Number.isFinite(dueAt) || dueAt <= now)) invalid("dueAt must be in the future");
    if (b.audience !== "all" && b.audience !== "selected") invalid("audience is invalid");
    const audience = b.audience as "all" | "selected";
    let targetLinkIds: string[] = [];
    if (audience === "selected") {
        if (!Array.isArray(b.targetLinkIds) || b.targetLinkIds.some(i => typeof i !== "string" || !i || i.length > 80)) invalid("targetLinkIds is invalid");
        targetLinkIds = [...new Set(b.targetLinkIds as string[])];
        if (!targetLinkIds.length || targetLinkIds.length > 1000) invalid("Select at least one student");
    }
    const status = b.status === undefined ? undefined : STATUSES.includes(b.status as ChallengeStatus) ? b.status as ChallengeStatus : invalid("status is invalid");
    return {
        title, instructions, kind, payload: parsePayload(kind, b.payload),
        targetWpm: parseTarget(b.targetWpm, 400, "targetWpm"), targetAccuracy: parseTarget(b.targetAccuracy, 100, "targetAccuracy"),
        dueAt: dueAt as number | null, audience, targetLinkIds, ...(status ? { status } : {}),
    };
}

const toChallenge = (r: Row, targetLinkIds: string[]): Challenge => ({
    id: String(r.id), title: String(r.title), instructions: String(r.instructions), kind: String(r.kind) as ChallengeKind,
    payload: JSON.parse(String(r.payload)) as ChallengePayload, targetWpm: num(r.target_wpm), targetAccuracy: num(r.target_accuracy),
    dueAt: num(r.due_at), audience: String(r.audience) as "all" | "selected", targetLinkIds, status: String(r.status) as ChallengeStatus, createdAt: Number(r.created_at),
});

async function loadChallenges(client: Client, where: string, args: InValue[]): Promise<Challenge[]> {
    const rows = (await client.execute({ sql: `select * from challenge where ${where} order by created_at desc, id`, args })).rows;
    if (!rows.length) return [];
    const targets = new Map<string, string[]>();
    const ids = rows.map(r => String(r.id));
    for (let i = 0; i < ids.length; i += 200) {
        const part = ids.slice(i, i + 200);
        const t = await client.execute({ sql: `select challenge_id, link_id from challenge_target where challenge_id in (${placeholders(part.length)}) order by link_id`, args: part });
        for (const row of t.rows) { const k = String(row.challenge_id); targets.set(k, [...(targets.get(k) ?? []), String(row.link_id)]); }
    }
    return rows.map(r => toChallenge(r, targets.get(String(r.id)) ?? []));
}

const meets = (c: { targetWpm: number | null; targetAccuracy: number | null }, wpm: number, accuracy: number) =>
    (c.targetWpm === null || wpm >= c.targetWpm) && (c.targetAccuracy === null || accuracy >= c.targetAccuracy);

/** Active challenges addressed to an active link (shared by the student list, results and counts). */
const ADDRESSED = `from challenge c join teacher_link l on l.teacher_id = c.teacher_id
    where l.id = ? and l.status = 'active' and c.status = 'active'
    and (c.audience = 'all' or exists (select 1 from challenge_target t where t.challenge_id = c.id and t.link_id = l.id))`;

/** Called by core when a session arrives with challengeId for an active link. Idempotent per (challenge, link, session). */
export async function recordChallengeResult(client: Client, linkId: string, challengeId: string, session: { id: string; wpm: number; accuracy: number; timestamp: number }): Promise<void> {
    if (!Number.isFinite(session.wpm) || !Number.isFinite(session.accuracy) || !Number.isFinite(session.timestamp) || !session.id) return;
    const addressed = await client.execute({ sql: `select c.id ${ADDRESSED} and c.id = ?`, args: [linkId, challengeId] });
    if (!addressed.rows.length) return;
    await client.execute({
        sql: `insert or ignore into challenge_result (challenge_id, link_id, session_id, wpm, accuracy, ts) values (?, ?, ?, ?, ?, ?)`,
        args: [challengeId, linkId, session.id, session.wpm, session.accuracy, session.timestamp],
    });
}

/** Number of active challenges addressed to the link that are not done yet (overdue ones still count). */
export async function openChallengeCount(client: Client, linkId: string, _now = Date.now()): Promise<number> {
    const r = await client.execute({
        sql: `select count(*) as n ${ADDRESSED} and not exists (select 1 from challenge_result r where r.challenge_id = c.id and r.link_id = l.id)`,
        args: [linkId],
    });
    return Number(r.rows[0]?.n ?? 0);
}

/** Remove everything challenge-related for the link (called when a student leaves with purge). */
export async function purgeChallengeData(client: Client, linkId: string): Promise<void> {
    await client.batch([
        { sql: `delete from challenge_result where link_id = ?`, args: [linkId] },
        { sql: `delete from challenge_target where link_id = ?`, args: [linkId] },
    ], "write");
}

async function studentChallenges(client: Client, studentId: string, now: number): Promise<StudentChallenge[]> {
    const link = (await client.execute({ sql: `select id from teacher_link where student_id = ? and status = 'active'`, args: [studentId] })).rows[0];
    if (!link) return [];
    const linkId = String(link.id);
    const rows = (await client.execute({ sql: `select c.* ${ADDRESSED} order by c.created_at desc, c.id`, args: [linkId] })).rows;
    const results = (await client.execute({ sql: `select challenge_id, wpm, accuracy from challenge_result where link_id = ?`, args: [linkId] })).rows;
    return rows.map(r => {
        const c = toChallenge(r, []);
        const mine = results.filter(x => String(x.challenge_id) === c.id);
        const bestWpm = mine.length ? Math.max(...mine.map(x => Number(x.wpm))) : null;
        const bestAccuracy = mine.length ? Math.max(...mine.map(x => Number(x.accuracy))) : null;
        const done = mine.length > 0;
        return {
            id: c.id, title: c.title, instructions: c.instructions, kind: c.kind, payload: c.payload,
            targetWpm: c.targetWpm, targetAccuracy: c.targetAccuracy, dueAt: c.dueAt,
            state: done ? "done" : c.dueAt !== null && c.dueAt < now ? "overdue" : "todo",
            bestWpm, bestAccuracy, metTarget: mine.some(x => meets(c, Number(x.wpm), Number(x.accuracy))),
        } satisfies StudentChallenge;
    });
}

async function challengeDetail(client: Client, teacherId: string, challenge: Challenge): Promise<ChallengeDetail> {
    const links = challenge.audience === "all"
        ? (await client.execute({ sql: `select id, student_id, nickname from teacher_link where teacher_id = ? and status = 'active' order by requested_at, id`, args: [teacherId] })).rows
        : challenge.targetLinkIds.length
            ? (await client.execute({ sql: `select id, student_id, nickname from teacher_link where teacher_id = ? and status in ('active','paused') and id in (${placeholders(challenge.targetLinkIds.length)}) order by requested_at, id`, args: [teacherId, ...challenge.targetLinkIds] })).rows
            : [];
    const results = (await client.execute({ sql: `select link_id, wpm, accuracy, ts from challenge_result where challenge_id = ?`, args: [challenge.id] })).rows;
    const names = new Map<string, string>();
    const studentIds = links.map(l => String(l.student_id));
    if (studentIds.length) {
        const users = await client.execute({ sql: `select id, name from "user" where id in (${placeholders(studentIds.length)})`, args: studentIds });
        for (const u of users.rows) names.set(String(u.id), String(u.name));
    }
    const rows: ChallengeResultRow[] = links.map(l => {
        const mine = results.filter(r => String(r.link_id) === String(l.id));
        return {
            linkId: String(l.id), displayName: (l.nickname ? String(l.nickname) : names.get(String(l.student_id))) || "Student", completed: mine.length > 0,
            bestWpm: mine.length ? Math.max(...mine.map(r => Number(r.wpm))) : null,
            bestAccuracy: mine.length ? Math.max(...mine.map(r => Number(r.accuracy))) : null,
            metTarget: mine.some(r => meets(challenge, Number(r.wpm), Number(r.accuracy))),
            completedAt: mine.length ? Math.min(...mine.map(r => Number(r.ts))) : null,
        };
    });
    return { challenge, results: rows };
}

/** Rejects link ids that are not this teacher's active/paused links (same error for foreign and unknown ids). */
async function assertOwnedLinks(client: Client, teacherId: string, ids: string[]): Promise<void> {
    if (!ids.length) return;
    const r = await client.execute({ sql: `select count(*) as n from teacher_link where teacher_id = ? and status in ('active','paused') and id in (${placeholders(ids.length)})`, args: [teacherId, ...ids] });
    if (Number(r.rows[0]?.n) !== ids.length) invalid("targetLinkIds is invalid");
}

async function activeCount(client: Client, teacherId: string): Promise<number> {
    return Number((await client.execute({ sql: `select count(*) as n from challenge where teacher_id = ? and status = 'active'`, args: [teacherId] })).rows[0]?.n ?? 0);
}

const limitReached = (ctx: TeacherCtx) => ctx.json({ error: `You can have at most ${MAX_ACTIVE_CHALLENGES} active challenges. Close one first.`, code: "limit_reached" }, 402);

async function create(ctx: TeacherCtx, teacherId: string, now: number): Promise<Response> {
    const input = parseChallengeInput(await readBody(ctx.request), now);
    await assertOwnedLinks(ctx.client, teacherId, input.targetLinkIds);
    const status = input.status ?? "active";
    if (status === "active" && await activeCount(ctx.client, teacherId) >= MAX_ACTIVE_CHALLENGES) return limitReached(ctx);
    const id = crypto.randomUUID();
    await ctx.client.batch([
        { sql: `insert into challenge (id, teacher_id, title, instructions, kind, payload, target_wpm, target_accuracy, due_at, audience, status, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [id, teacherId, input.title, input.instructions, input.kind, JSON.stringify(input.payload), input.targetWpm, input.targetAccuracy, input.dueAt, input.audience, status, now, now] },
        ...input.targetLinkIds.map(linkId => ({ sql: `insert into challenge_target (challenge_id, link_id) values (?, ?)`, args: [id, linkId] })),
    ], "write");
    const [challenge] = await loadChallenges(ctx.client, `id = ?`, [id]);
    return ctx.json({ challenge }, 201);
}

async function update(ctx: TeacherCtx, teacherId: string, existing: Challenge, now: number): Promise<Response> {
    const patch = await readBody(ctx.request);
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return invalid("Expected a JSON object");
    const p = patch as Record<string, unknown>;
    // dueAt is only required to be in the future when it changes, so unrelated edits to an overdue challenge still work.
    const dueChanged = "dueAt" in p && (p.dueAt ?? null) !== existing.dueAt;
    const merged = parseChallengeInput({ ...existing, ...p, ...(dueChanged ? {} : { dueAt: null }) }, now);
    const dueAt = dueChanged ? merged.dueAt : existing.dueAt;
    if (merged.audience === "all") merged.targetLinkIds = [];
    await assertOwnedLinks(ctx.client, teacherId, merged.targetLinkIds);
    const status = merged.status ?? existing.status;
    if (status === "active" && existing.status !== "active" && await activeCount(ctx.client, teacherId) >= MAX_ACTIVE_CHALLENGES) return limitReached(ctx);
    await ctx.client.batch([
        { sql: `update challenge set title = ?, instructions = ?, kind = ?, payload = ?, target_wpm = ?, target_accuracy = ?, due_at = ?, audience = ?, status = ?, updated_at = ? where id = ? and teacher_id = ?`,
          args: [merged.title, merged.instructions, merged.kind, JSON.stringify(merged.payload), merged.targetWpm, merged.targetAccuracy, dueAt, merged.audience, status, now, existing.id, teacherId] },
        { sql: `delete from challenge_target where challenge_id = ?`, args: [existing.id] },
        ...merged.targetLinkIds.map(linkId => ({ sql: `insert into challenge_target (challenge_id, link_id) values (?, ?)`, args: [existing.id, linkId] })),
    ], "write");
    const [challenge] = await loadChallenges(ctx.client, `id = ?`, [existing.id]);
    return ctx.json({ challenge });
}

async function readBody(request: Request): Promise<unknown> {
    try { return await request.json(); } catch { return invalid("Invalid JSON body"); }
}

const CHALLENGE_PATH = /^\/api\/teacher\/challenges\/([^/]+)$/;

export const teacherChallengesRoute: TeacherRoute = async ctx => {
    const path = ctx.pathname.length > 1 ? ctx.pathname.replace(/\/+$/, "") : ctx.pathname;
    const method = ctx.request.method.toUpperCase();
    const detailMatch = CHALLENGE_PATH.exec(path);
    const isStudent = path === "/api/student/challenges";
    if (!isStudent && path !== "/api/teacher/challenges" && !detailMatch) return null;
    const allowed = isStudent ? ["GET"] : detailMatch ? ["GET", "PATCH", "DELETE"] : ["GET", "POST"];
    if (!allowed.includes(method)) return ctx.json({ error: "Method not allowed" }, 405);
    try {
        const now = Date.now();
        if (isStudent) return ctx.json({ challenges: await studentChallenges(ctx.client, ctx.user.id, now) });
        const profile = await ctx.client.execute({ sql: `select user_id from teacher_profile where user_id = ?`, args: [ctx.user.id] });
        if (!profile.rows.length) return ctx.json({ error: "Teacher account required", code: "not_teacher" }, 403);
        const teacherId = ctx.user.id;
        if (!detailMatch) {
            if (method === "GET") return ctx.json({ challenges: await loadChallenges(ctx.client, `teacher_id = ?`, [teacherId]) });
            return await create(ctx, teacherId, now);
        }
        const [existing] = await loadChallenges(ctx.client, `id = ? and teacher_id = ?`, [detailMatch[1], teacherId]);
        if (!existing) return ctx.json({ error: "Challenge not found", code: "not_found" }, 404);
        if (method === "GET") return ctx.json(await challengeDetail(ctx.client, teacherId, existing));
        if (method === "PATCH") return await update(ctx, teacherId, existing, now);
        await ctx.client.batch([
            { sql: `delete from challenge_result where challenge_id = ?`, args: [existing.id] },
            { sql: `delete from challenge_target where challenge_id = ?`, args: [existing.id] },
            { sql: `delete from challenge where id = ? and teacher_id = ?`, args: [existing.id, teacherId] },
        ], "write");
        return ctx.json({ ok: true });
    } catch (e) {
        if (e instanceof Invalid) return ctx.json({ error: e.message, code: "invalid" }, 400);
        throw e;
    }
};
