import type { Client, InValue } from "@libsql/client";
import type { Env } from "./env";
import { JOIN_CODE_ALPHABET, TEACHER_LIMITS, type LinkStatus, type StudentLink, type TeacherMe, type TeacherState } from "../../lib/teacher/types";
import type { TeacherCtx, TeacherRoute } from "./teacherRoutes";
import { MAX_BATCH, PAGE, validSession } from "./sync";
import { teacherPlan, type TeacherPlanInfo } from "./teacherBilling";
import { openChallengeCount, purgeChallengeData, recordChallengeResult } from "./teacherChallenges";
import { purgeFeedback, unreadForStudent } from "./teacherFeedback";
import { rosterCsv, rosterEntries, teacherSummary } from "./teacherCoreStats";

/** OWNER: backend-core worker. Teacher profile, links, session ingest, roster, summary, CSV, student link endpoints. */

type User = { id: string; email: string };
const JOIN_ATTEMPTS_PER_MINUTE = 5;
const NAME_MAX = 60, LABEL_MAX = 40, CHALLENGE_ID_MAX = 80;
const LIVE = `('pending','active','paused')`;

const err = (ctx: TeacherCtx, error: string, status: number, code?: string) => ctx.json(code ? { error, code } : { error }, status);
const body = async (ctx: TeacherCtx): Promise<Record<string, unknown> | null> => {
    const b = await ctx.request.json().catch(() => null);
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
};
const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null);

export function newJoinCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(TEACHER_LIMITS.joinCodeLength));
    // 31-letter alphabet: reject bytes >= 248 (31 * 8) so every letter is equally likely.
    let out = "";
    for (const b of bytes) out += JOIN_CODE_ALPHABET[(b < 248 ? b : b % 248) % JOIN_CODE_ALPHABET.length];
    return out;
}
export const normalizeJoinCode = (raw: unknown): string | null => {
    if (typeof raw !== "string") return null;
    const code = raw.toUpperCase().replace(/[\s-]/g, "");
    return code.length === TEACHER_LIMITS.joinCodeLength && [...code].every(c => JOIN_CODE_ALPHABET.includes(c)) ? code : null;
};

async function isUniqueViolation(e: unknown) { return /unique|constraint/i.test(String((e as Error)?.message ?? e)); }

async function activeCount(client: Client, teacherId: string): Promise<number> {
    const r = await client.execute({ sql: `select count(*) as n from teacher_link where teacher_id = ? and status = 'active'`, args: [teacherId] });
    return Number(r.rows[0]?.n ?? 0);
}

/**
 * Plan lapse handling. Active links beyond the limit are paused (the oldest-accepted stay active);
 * spare capacity un-pauses the oldest paused links.
 */
export async function reconcileLinks(client: Client, teacherId: string, studentLimit: number): Promise<void> {
    const active = await client.execute({ sql: `select id from teacher_link where teacher_id = ? and status = 'active' order by accepted_at asc, id asc`, args: [teacherId] });
    if (active.rows.length > studentLimit) {
        const excess = active.rows.slice(studentLimit).map(r => String(r.id));
        await client.batch(excess.map(id => ({ sql: `update teacher_link set status = 'paused' where id = ? and status = 'active'`, args: [id] })), "write");
    } else if (active.rows.length < studentLimit) {
        const paused = await client.execute({ sql: `select id from teacher_link where teacher_id = ? and status = 'paused' order by accepted_at asc, id asc limit ?`, args: [teacherId, studentLimit - active.rows.length] });
        if (paused.rows.length) await client.batch(paused.rows.map(r => ({ sql: `update teacher_link set status = 'active' where id = ? and status = 'paused'`, args: [String(r.id)] })), "write");
    }
}

type Profile = { displayName: string; school: string | null; joinCode: string; autoAccept: boolean };
async function profileOf(client: Client, userId: string): Promise<Profile | null> {
    const r = await client.execute({ sql: `select display_name, school, join_code, auto_accept from teacher_profile where user_id = ?`, args: [userId] });
    const row = r.rows[0];
    return row ? { displayName: String(row.display_name), school: row.school ? String(row.school) : null, joinCode: String(row.join_code), autoAccept: Number(row.auto_accept) === 1 } : null;
}

async function planFor(ctx: TeacherCtx): Promise<TeacherPlanInfo> {
    const info = await teacherPlan(ctx.client, ctx.env, ctx.user);
    await reconcileLinks(ctx.client, ctx.user.id, info.studentLimit);
    return info;
}

async function teacherState(ctx: TeacherCtx, profile: Profile): Promise<TeacherState> {
    const info = await planFor(ctx);
    return { ...profile, plan: info.plan, studentLimit: info.studentLimit, used: await activeCount(ctx.client, ctx.user.id), billing: info.billing };
}

/** /api/me must keep working on databases where migration 0009 is not applied yet. */
const missingTable = (e: unknown) => /no such table/i.test(String((e as Error)?.message ?? e));

export async function teacherMe(client: Client, env: Env, user: User): Promise<TeacherMe | null> {
    try { return await teacherMeUnsafe(client, env, user); } catch (e) { if (missingTable(e)) return null; throw e; }
}
async function teacherMeUnsafe(client: Client, env: Env, user: User): Promise<TeacherMe | null> {
    if (!(await profileOf(client, user.id))) return null;
    const info = await teacherPlan(client, env, user);
    return { enabled: true, plan: info.plan, studentLimit: info.studentLimit, used: await activeCount(client, user.id) };
}

export async function studentLinkFor(client: Client, userId: string, env?: Env): Promise<StudentLink | null> {
    try { return await studentLinkUnsafe(client, userId, env); } catch (e) { if (missingTable(e)) return null; throw e; }
}
async function studentLinkUnsafe(client: Client, userId: string, env?: Env): Promise<StudentLink | null> {
    const r = await client.execute({
        sql: `select l.id, l.teacher_id, l.status, l.share_enabled, l.requested_at, l.accepted_at, p.display_name, p.school, tu.email as teacher_email
              from teacher_link l join teacher_profile p on p.user_id = l.teacher_id left join "user" tu on tu.id = l.teacher_id
              where l.student_id = ? and l.status in ${LIVE} order by l.requested_at desc limit 1`,
        args: [userId],
    });
    const row = r.rows[0];
    if (!row) return null;
    const status = String(row.status) as LinkStatus, linkId = String(row.id), teacherId = String(row.teacher_id);
    let limited = status === "paused";
    if (status === "pending" && env) {
        const info = await teacherPlan(client, env, { id: teacherId, email: String(row.teacher_email ?? "") });
        limited = (await activeCount(client, teacherId)) >= info.studentLimit;
    }
    const active = status === "active";
    return {
        linkId, status, teacherName: String(row.display_name), school: row.school ? String(row.school) : null,
        shareEnabled: Number(row.share_enabled) === 1, requestedAt: Number(row.requested_at), acceptedAt: row.accepted_at == null ? null : Number(row.accepted_at),
        limited, unreadFeedback: active ? await unreadForStudent(client, linkId) : 0, openChallenges: active ? await openChallengeCount(client, linkId) : 0,
    };
}

// ---------- teacher endpoints ----------

async function createTeacher(ctx: TeacherCtx): Promise<Response> {
    const existing = await profileOf(ctx.client, ctx.user.id);
    if (existing) return ctx.json({ teacher: await teacherState(ctx, existing) });
    const b = await body(ctx);
    const displayName = str(b?.displayName, NAME_MAX);
    if (!displayName) return err(ctx, "Display name is required", 400, "invalid");
    const school = b?.school == null || b.school === "" ? null : str(b.school, 100);
    if (b?.school != null && b.school !== "" && !school) return err(ctx, "School is too long", 400, "invalid");
    const now = Date.now();
    for (let attempt = 0; attempt < 5; attempt++) {
        try {
            await ctx.client.execute({ sql: `insert into teacher_profile (user_id, display_name, school, join_code, auto_accept, code_rotated_at, created_at) values (?, ?, ?, ?, 0, ?, ?)`, args: [ctx.user.id, displayName, school, newJoinCode(), now, now] });
            break;
        } catch (e) {
            if (!(await isUniqueViolation(e)) || attempt === 4) throw e;
            if (await profileOf(ctx.client, ctx.user.id)) break; // concurrent create
        }
    }
    return ctx.json({ teacher: await teacherState(ctx, (await profileOf(ctx.client, ctx.user.id))!) }, 201);
}

async function patchTeacher(ctx: TeacherCtx, profile: Profile): Promise<Response> {
    const b = await body(ctx);
    if (!b) return err(ctx, "Invalid body", 400, "invalid");
    const sets: string[] = [], args: InValue[] = [];
    if ("displayName" in b) { const v = str(b.displayName, NAME_MAX); if (!v) return err(ctx, "Invalid display name", 400, "invalid"); sets.push("display_name = ?"); args.push(v); }
    if ("school" in b) {
        const v = b.school == null || b.school === "" ? null : str(b.school, 100);
        if (b.school != null && b.school !== "" && !v) return err(ctx, "Invalid school", 400, "invalid");
        sets.push("school = ?"); args.push(v);
    }
    if ("autoAccept" in b) { if (typeof b.autoAccept !== "boolean") return err(ctx, "Invalid autoAccept", 400, "invalid"); sets.push("auto_accept = ?"); args.push(b.autoAccept ? 1 : 0); }
    if (sets.length) await ctx.client.execute({ sql: `update teacher_profile set ${sets.join(", ")} where user_id = ?`, args: [...args, ctx.user.id] });
    return ctx.json({ teacher: await teacherState(ctx, (await profileOf(ctx.client, ctx.user.id)) ?? profile) });
}

async function rotateCode(ctx: TeacherCtx): Promise<Response> {
    for (let attempt = 0; attempt < 5; attempt++) {
        const joinCode = newJoinCode();
        try {
            await ctx.client.execute({ sql: `update teacher_profile set join_code = ?, code_rotated_at = ? where user_id = ?`, args: [joinCode, Date.now(), ctx.user.id] });
            return ctx.json({ joinCode });
        } catch (e) {
            if (!(await isUniqueViolation(e)) || attempt === 4) throw e;
        }
    }
    return err(ctx, "Could not rotate code", 500);
}

type LinkRow = { id: string; studentId: string; status: LinkStatus };
async function ownedLink(ctx: TeacherCtx, linkId: string): Promise<LinkRow | null> {
    const r = await ctx.client.execute({ sql: `select id, student_id, status from teacher_link where id = ? and teacher_id = ?`, args: [linkId, ctx.user.id] });
    const row = r.rows[0];
    return row ? { id: String(row.id), studentId: String(row.student_id), status: String(row.status) as LinkStatus } : null;
}

async function patchLink(ctx: TeacherCtx, linkId: string): Promise<Response> {
    const link = await ownedLink(ctx, linkId);
    if (!link) return err(ctx, "Student not found", 404, "not_found");
    const b = await body(ctx);
    if (!b) return err(ctx, "Invalid body", 400, "invalid");
    const action = b.action;
    if (action !== undefined && action !== "approve" && action !== "decline" && action !== "remove") return err(ctx, "Unknown action", 400, "invalid");
    const label = (v: unknown): string | null | undefined => (v === undefined ? undefined : v === null || v === "" ? null : str(v, LABEL_MAX) ?? undefined);
    const groupLabel = label(b.groupLabel), nickname = label(b.nickname);
    if (("groupLabel" in b && groupLabel === undefined) || ("nickname" in b && nickname === undefined)) return err(ctx, `Labels can be at most ${LABEL_MAX} characters`, 400, "invalid");

    const now = Date.now();
    if (action === "approve") {
        const info = await planFor(ctx);
        const fresh = (await ownedLink(ctx, linkId))!;
        if (fresh.status === "pending") {
            if ((await activeCount(ctx.client, ctx.user.id)) >= info.studentLimit) return err(ctx, "Student limit reached for your plan", 402, "limit_reached");
            await ctx.client.execute({ sql: `update teacher_link set status = 'active', accepted_at = ? where id = ? and status = 'pending'`, args: [now, linkId] });
        } else if (fresh.status !== "active" && fresh.status !== "paused") return err(ctx, "This request is no longer open", 409, "not_found");
    } else if (action === "decline" || action === "remove") {
        if (action === "decline" && link.status !== "pending") return err(ctx, "Only pending requests can be declined", 409, "invalid");
        if (link.status === "removed" || link.status === "left") return err(ctx, "Student not found", 404, "not_found");
        await ctx.client.batch([
            { sql: `update teacher_link set status = 'removed', ended_at = ?, ended_by = 'teacher' where id = ? and teacher_id = ?`, args: [now, linkId, ctx.user.id] },
            { sql: `delete from teacher_session where link_id = ?`, args: [linkId] },
        ], "write");
    }
    const sets: string[] = [], args: InValue[] = [];
    if (groupLabel !== undefined) { sets.push("group_label = ?"); args.push(groupLabel); }
    if (nickname !== undefined) { sets.push("nickname = ?"); args.push(nickname); }
    if (sets.length) await ctx.client.execute({ sql: `update teacher_link set ${sets.join(", ")} where id = ? and teacher_id = ?`, args: [...args, linkId, ctx.user.id] });
    const [student] = await rosterEntries(ctx.client, ctx.user.id, now, linkId);
    return ctx.json({ student });
}

async function studentSessions(ctx: TeacherCtx, linkId: string): Promise<Response> {
    await planFor(ctx);
    const link = await ownedLink(ctx, linkId);
    if (!link) return err(ctx, "Student not found", 404, "not_found");
    const since = Number(new URL(ctx.request.url).searchParams.get("since")) || 0;
    const r = await ctx.client.execute({ sql: `select data, server_at from teacher_session where link_id = ? and server_at > ? order by server_at asc limit ?`, args: [linkId, since, PAGE + 1] });
    const rows = r.rows.slice(0, PAGE);
    return ctx.json({ sessions: rows.map(x => JSON.parse(String(x.data))), cursor: Math.max(since, ...rows.map(x => Number(x.server_at))), more: r.rows.length > PAGE });
}

async function exportCsv(ctx: TeacherCtx): Promise<Response> {
    const info = await planFor(ctx);
    if (info.plan === "free") return err(ctx, "Teacher Premium required", 402);
    const csv = rosterCsv(await rosterEntries(ctx.client, ctx.user.id, Date.now()));
    return new Response(csv, { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="ninjatype-class.csv"', "cache-control": "no-store" } });
}

// ---------- student endpoints ----------

async function joinAllowed(ctx: TeacherCtx): Promise<boolean> {
    const now = Date.now();
    await ctx.client.execute({ sql: `delete from teacher_join_attempt where user_id = ? and at < ?`, args: [ctx.user.id, now - 60_000] });
    const r = await ctx.client.execute({ sql: `select count(*) as n from teacher_join_attempt where user_id = ?`, args: [ctx.user.id] });
    if (Number(r.rows[0]?.n ?? 0) >= JOIN_ATTEMPTS_PER_MINUTE) return false;
    await ctx.client.execute({ sql: `insert into teacher_join_attempt (user_id, at) values (?, ?)`, args: [ctx.user.id, now] });
    return true;
}

/** Resolves a join code to its teacher after rate limiting; returns a Response on failure. */
async function resolveCode(ctx: TeacherCtx): Promise<Response | { teacherId: string; profile: Profile }> {
    if (!(await joinAllowed(ctx))) return err(ctx, "Too many attempts. Try again in a minute.", 429, "rate_limited");
    const code = normalizeJoinCode((await body(ctx))?.code);
    if (!code) return err(ctx, "That code does not look right", 400, "invalid_code");
    const r = await ctx.client.execute({ sql: `select user_id from teacher_profile where join_code = ?`, args: [code] });
    const teacherId = r.rows[0] ? String(r.rows[0].user_id) : null;
    if (!teacherId) return err(ctx, "That code does not match a teacher", 400, "invalid_code");
    if (teacherId === ctx.user.id) return err(ctx, "You can't join your own class", 400, "invalid_code");
    return { teacherId, profile: (await profileOf(ctx.client, teacherId))! };
}

async function endLink(client: Client, linkId: string, endedBy: "student" | "teacher", purge: boolean, now: number): Promise<void> {
    await client.execute({ sql: `update teacher_link set status = 'left', ended_at = ?, ended_by = ?, share_enabled = 0 where id = ?`, args: [now, endedBy, linkId] });
    if (purge) {
        await client.execute({ sql: `delete from teacher_session where link_id = ?`, args: [linkId] });
        await purgeChallengeData(client, linkId);
        await purgeFeedback(client, linkId);
    }
}

async function join(ctx: TeacherCtx): Promise<Response> {
    const found = await resolveCode(ctx);
    if (found instanceof Response) return found;
    const now = Date.now();
    const current = await ctx.client.execute({ sql: `select id from teacher_link where student_id = ? and status in ${LIVE}`, args: [ctx.user.id] });
    for (const row of current.rows) await endLink(ctx.client, String(row.id), "student", true, now);

    const owner = await ctx.client.execute({ sql: `select id, email from "user" where id = ?`, args: [found.teacherId] });
    const info = await teacherPlan(ctx.client, ctx.env, { id: found.teacherId, email: String(owner.rows[0]?.email ?? "") });
    await reconcileLinks(ctx.client, found.teacherId, info.studentLimit);
    const autoAccept = found.profile.autoAccept && (await activeCount(ctx.client, found.teacherId)) < info.studentLimit;
    const id = crypto.randomUUID();
    try {
        await ctx.client.execute({ sql: `insert into teacher_link (id, teacher_id, student_id, status, share_enabled, requested_at, accepted_at) values (?, ?, ?, ?, 0, ?, ?)`, args: [id, found.teacherId, ctx.user.id, autoAccept ? "active" : "pending", now, autoAccept ? now : null] });
    } catch (e) {
        if (await isUniqueViolation(e)) return err(ctx, "You are already joining a class", 409, "invalid");
        throw e;
    }
    return ctx.json({ link: await studentLinkFor(ctx.client, ctx.user.id, ctx.env) });
}

async function setShare(ctx: TeacherCtx): Promise<Response> {
    const b = await body(ctx);
    if (!b || typeof b.enabled !== "boolean") return err(ctx, "Invalid body", 400, "invalid");
    const backfill = b.backfillSince;
    if (backfill != null && (typeof backfill !== "number" || !Number.isFinite(backfill) || backfill < 0)) return err(ctx, "Invalid backfillSince", 400, "invalid");
    const now = Date.now();
    const res = b.enabled
        ? await ctx.client.execute({ sql: `update teacher_link set share_enabled = 1, share_since = ? where student_id = ? and status in ${LIVE}`, args: [typeof backfill === "number" ? Math.floor(backfill) : now, ctx.user.id] })
        : await ctx.client.execute({ sql: `update teacher_link set share_enabled = 0 where student_id = ? and status in ${LIVE}`, args: [ctx.user.id] });
    if (!res.rowsAffected) return err(ctx, "You are not in a class", 404, "not_found");
    return ctx.json({ link: await studentLinkFor(ctx.client, ctx.user.id, ctx.env) });
}

async function postSessions(ctx: TeacherCtx): Promise<Response> {
    const b = await body(ctx);
    if (!b || !Array.isArray(b.sessions)) return err(ctx, "Invalid body", 400, "invalid");
    if (b.sessions.length > MAX_BATCH) return err(ctx, "Batch too large", 413);
    const challengeId = b.challengeId == null ? null : typeof b.challengeId === "string" && b.challengeId && b.challengeId.length <= CHALLENGE_ID_MAX ? b.challengeId : undefined;
    if (challengeId === undefined) return err(ctx, "Invalid challengeId", 400, "invalid");
    const r = await ctx.client.execute({ sql: `select id, status, share_enabled, share_since from teacher_link where student_id = ? and status in ${LIVE}`, args: [ctx.user.id] });
    const link = r.rows[0];
    if (!link) return err(ctx, "You are not in a class", 404, "not_found");
    if (link.status === "paused") return err(ctx, "This class is paused", 403, "paused");
    if (link.status !== "active") return ctx.json({ accepted: 0 });
    const linkId = String(link.id), sharing = Number(link.share_enabled) === 1, since = Number(link.share_since ?? 0);
    const sessions = b.sessions.map(validSession).filter((s): s is NonNullable<ReturnType<typeof validSession>> => s !== null)
        .filter(s => challengeId !== null || (sharing && s.timestamp >= since));
    const base = Date.now() * 1000;
    if (sessions.length) {
        await ctx.client.batch(sessions.map((s, i) => ({ sql: `insert or ignore into teacher_session (link_id, session_id, ts, data, server_at, challenge_id) values (?, ?, ?, ?, ?, ?)`, args: [linkId, s.id, s.timestamp, JSON.stringify(s), base + i, challengeId] })), "write");
        if (challengeId !== null) {
            for (const s of sessions) await recordChallengeResult(ctx.client, linkId, challengeId, { id: s.id, wpm: Number(s.wpm), accuracy: Number(s.accuracy), timestamp: s.timestamp });
        }
    }
    return ctx.json({ accepted: sessions.length });
}

async function leave(ctx: TeacherCtx): Promise<Response> {
    const b = await body(ctx);
    const r = await ctx.client.execute({ sql: `select id from teacher_link where student_id = ? and status in ${LIVE}`, args: [ctx.user.id] });
    for (const row of r.rows) await endLink(ctx.client, String(row.id), "student", b?.purge === true, Date.now());
    return ctx.json({ ok: true });
}

export const teacherCoreRoute: TeacherRoute = async ctx => {
    const path = ctx.pathname.replace(/(.)\/$/, "$1"), method = ctx.request.method;
    const is = (m: string, p: string) => method === m && path === p;

    if (path.startsWith("/api/student/")) {
        if (is("GET", "/api/student/teacher")) return ctx.json({ link: await studentLinkFor(ctx.client, ctx.user.id, ctx.env) });
        if (is("POST", "/api/student/join/preview")) {
            const found = await resolveCode(ctx);
            return found instanceof Response ? found : ctx.json({ teacher: { displayName: found.profile.displayName, school: found.profile.school } });
        }
        if (is("POST", "/api/student/join")) return join(ctx);
        if (is("POST", "/api/student/share")) return setShare(ctx);
        if (is("POST", "/api/student/sessions")) return postSessions(ctx);
        if (is("DELETE", "/api/student/teacher")) return leave(ctx);
        return null;
    }

    const linkMatch = /^\/api\/teacher\/links\/([^/]+)$/.exec(path), sessionsMatch = /^\/api\/teacher\/students\/([^/]+)\/sessions$/.exec(path);
    const owned = is("POST", "/api/teacher") || is("GET", "/api/teacher") || is("PATCH", "/api/teacher") || is("POST", "/api/teacher/code/rotate") || is("GET", "/api/teacher/roster")
        || is("GET", "/api/teacher/summary") || is("GET", "/api/teacher/export.csv") || (method === "PATCH" && !!linkMatch) || (method === "GET" && !!sessionsMatch);
    if (!owned) return null;
    if (is("POST", "/api/teacher")) return createTeacher(ctx);
    const profile = await profileOf(ctx.client, ctx.user.id);
    if (!profile) return err(ctx, "Teacher mode is not enabled", 404, "not_teacher");
    if (is("GET", "/api/teacher")) return ctx.json({ teacher: await teacherState(ctx, profile) });
    if (is("PATCH", "/api/teacher")) return patchTeacher(ctx, profile);
    if (is("POST", "/api/teacher/code/rotate")) return rotateCode(ctx);
    if (is("GET", "/api/teacher/roster")) { await planFor(ctx); return ctx.json({ students: await rosterEntries(ctx.client, ctx.user.id, Date.now()) }); }
    if (is("GET", "/api/teacher/summary")) { await planFor(ctx); return ctx.json({ summary: await teacherSummary(ctx.client, ctx.user.id, Date.now()) }); }
    if (is("GET", "/api/teacher/export.csv")) return exportCsv(ctx);
    if (linkMatch) return patchLink(ctx, decodeURIComponent(linkMatch[1]));
    return studentSessions(ctx, decodeURIComponent(sessionsMatch![1]));
};
