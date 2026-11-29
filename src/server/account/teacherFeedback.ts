import type { Client, InValue } from "@libsql/client";
import { TEACHER_LIMITS, type FeedbackMessage } from "../../lib/teacher/types";
import type { TeacherCtx, TeacherRoute } from "./teacherRoutes";

/** Teacher -> student feedback and student replies. Plain text only; every query is scoped through teacher_link ownership. */
export const TEACHER_FEEDBACK_PER_HOUR = 60;
export const STUDENT_REPLIES_PER_DAY = 20;
const HOUR = 3_600_000, DAY = 86_400_000;
const MAX_LINKS_PER_SEND = 500;
const MESSAGE_PAGE = 200;

/** Unread teacher messages for a student's link. */
export async function unreadForStudent(client: Client, linkId: string): Promise<number> {
    const rs = await client.execute({ sql: `select count(*) as n from feedback where link_id = ? and author = 'teacher' and read_at is null`, args: [linkId] });
    return Number(rs.rows[0]?.n ?? 0);
}

/** linkId -> unread student replies, for all links of a teacher. */
export async function unreadFromStudents(client: Client, teacherId: string): Promise<Map<string, number>> {
    const rs = await client.execute({ sql: `select f.link_id as link_id, count(*) as n from feedback f join teacher_link l on l.id = f.link_id where l.teacher_id = ? and f.author = 'student' and f.read_at is null group by f.link_id`, args: [teacherId] });
    return new Map(rs.rows.map(r => [String(r.link_id), Number(r.n)]));
}

/** Delete feedback for the link (student left with purge). */
export async function purgeFeedback(client: Client, linkId: string): Promise<void> {
    await client.execute({ sql: `delete from feedback where link_id = ?`, args: [linkId] });
}

/** Strips control characters (keeping newline and tab), normalises line endings and trims. Returns null unless 1..max chars remain. */
export function cleanFeedbackBody(raw: unknown, max: number): string | null {
    if (typeof raw !== "string" || raw.length > max * 4) return null;
    // eslint-disable-next-line no-control-regex
    const body = raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u2028\u2029]/g, "").trim();
    return body.length >= 1 && body.length <= max ? body : null;
}

const optionalId = (v: unknown): string | null | undefined => v === undefined || v === null ? null : typeof v === "string" && v.length > 0 && v.length <= 80 ? v : undefined;

const toMessage = (r: Record<string, unknown>): FeedbackMessage => ({
    id: String(r.id), linkId: String(r.link_id), author: r.author === "student" ? "student" : "teacher", body: String(r.body),
    sessionId: r.session_id === null ? null : String(r.session_id), challengeId: r.challenge_id === null ? null : String(r.challenge_id),
    createdAt: Number(r.created_at), readAt: r.read_at === null ? null : Number(r.read_at),
});

async function listMessages(client: Client, linkId: string): Promise<FeedbackMessage[]> {
    const rs = await client.execute({ sql: `select * from (select * from feedback where link_id = ? order by created_at desc, id desc limit ?) order by created_at asc, id asc`, args: [linkId, MESSAGE_PAGE] });
    return rs.rows.map(r => toMessage(r as unknown as Record<string, unknown>));
}

const invalid = (ctx: TeacherCtx, error: string) => ctx.json({ error, code: "invalid" }, 400);
const rateLimited = (ctx: TeacherCtx) => ctx.json({ error: "Too many messages. Try again later.", code: "rate_limited" }, 429);

async function teacherGet(ctx: TeacherCtx, linkId: string): Promise<Response> {
    const { client, user, json } = ctx;
    const link = await client.execute({ sql: `select id from teacher_link where id = ? and teacher_id = ?`, args: [linkId, user.id] });
    if (!link.rows[0]) return json({ error: "Student not found", code: "not_found" }, 404);
    const messages = await listMessages(client, linkId);
    await client.execute({ sql: `update feedback set read_at = ? where link_id = ? and author = 'student' and read_at is null`, args: [Date.now(), linkId] });
    return json({ messages });
}

async function teacherSend(ctx: TeacherCtx): Promise<Response> {
    const { client, user, json, request } = ctx;
    const body = (await request.json().catch(() => null)) as { linkIds?: unknown; body?: unknown; sessionId?: unknown; challengeId?: unknown } | null;
    if (!body || !Array.isArray(body.linkIds) || body.linkIds.length === 0 || body.linkIds.length > MAX_LINKS_PER_SEND || !body.linkIds.every(v => typeof v === "string" && v.length > 0 && v.length <= 80)) return invalid(ctx, "Choose at least one student.");
    const text = cleanFeedbackBody(body.body, TEACHER_LIMITS.feedbackMax);
    if (text === null) return invalid(ctx, `Write a message of 1-${TEACHER_LIMITS.feedbackMax} characters.`);
    const sessionId = optionalId(body.sessionId), challengeId = optionalId(body.challengeId);
    if (sessionId === undefined || challengeId === undefined) return invalid(ctx, "Invalid reference.");
    const linkIds = [...new Set(body.linkIds as string[])];

    const marks = linkIds.map(() => "?").join(",");
    const owned = await client.execute({ sql: `select id, status from teacher_link where teacher_id = ? and id in (${marks})`, args: [user.id, ...linkIds] });
    if (owned.rows.length !== linkIds.length) return json({ error: "Student not found", code: "not_found" }, 404);
    if (owned.rows.some(r => r.status === "paused")) return json({ error: "Your plan has lapsed. Upgrade to message paused students.", code: "paused" }, 403);
    if (owned.rows.some(r => r.status !== "active")) return json({ error: "Students must be active to receive feedback.", code: "not_found" }, 404);

    const now = Date.now();
    const recent = await client.execute({ sql: `select count(*) as n from feedback f join teacher_link l on l.id = f.link_id where l.teacher_id = ? and f.author = 'teacher' and f.created_at > ?`, args: [user.id, now - HOUR] });
    if (Number(recent.rows[0]?.n ?? 0) + linkIds.length > TEACHER_FEEDBACK_PER_HOUR) return rateLimited(ctx);

    const stmts = linkIds.map(linkId => ({ sql: `insert into feedback (id, link_id, author, body, session_id, challenge_id, created_at) values (?, ?, 'teacher', ?, ?, ?, ?)`, args: [crypto.randomUUID(), linkId, text, sessionId, challengeId, now] as InValue[] }));
    await client.batch(stmts, "write");
    return json({ sent: linkIds.length });
}

/** The student's current link that can hold a conversation (active, or paused = read-only). */
async function studentLink(client: Client, studentId: string): Promise<{ id: string; status: string } | null> {
    const rs = await client.execute({ sql: `select id, status from teacher_link where student_id = ? and status in ('active','paused') order by requested_at desc limit 1`, args: [studentId] });
    const row = rs.rows[0];
    return row ? { id: String(row.id), status: String(row.status) } : null;
}

async function studentGet(ctx: TeacherCtx): Promise<Response> {
    const link = await studentLink(ctx.client, ctx.user.id);
    if (!link) return ctx.json({ messages: [], unread: 0 });
    return ctx.json({ messages: await listMessages(ctx.client, link.id), unread: await unreadForStudent(ctx.client, link.id) });
}

async function studentReply(ctx: TeacherCtx): Promise<Response> {
    const { client, user, json, request } = ctx;
    const body = (await request.json().catch(() => null)) as { body?: unknown } | null;
    const text = cleanFeedbackBody(body?.body, TEACHER_LIMITS.feedbackMax);
    if (text === null) return invalid(ctx, `Write a message of 1-${TEACHER_LIMITS.feedbackMax} characters.`);
    const link = await studentLink(client, user.id);
    if (!link) return json({ error: "You are not linked to a teacher.", code: "not_found" }, 404);
    if (link.status !== "active") return json({ error: "This class is paused.", code: "paused" }, 403);
    const now = Date.now();
    const recent = await client.execute({ sql: `select count(*) as n from feedback where link_id = ? and author = 'student' and created_at > ?`, args: [link.id, now - DAY] });
    if (Number(recent.rows[0]?.n ?? 0) >= STUDENT_REPLIES_PER_DAY) return rateLimited(ctx);
    const id = crypto.randomUUID();
    await client.execute({ sql: `insert into feedback (id, link_id, author, body, session_id, challenge_id, created_at) values (?, ?, 'student', ?, null, null, ?)`, args: [id, link.id, text, now] });
    return json({ message: { id, linkId: link.id, author: "student", body: text, sessionId: null, challengeId: null, createdAt: now, readAt: null } satisfies FeedbackMessage });
}

async function studentRead(ctx: TeacherCtx): Promise<Response> {
    const link = await studentLink(ctx.client, ctx.user.id);
    if (link) await ctx.client.execute({ sql: `update feedback set read_at = ? where link_id = ? and author = 'teacher' and read_at is null`, args: [Date.now(), link.id] });
    return ctx.json({ ok: true });
}

export const teacherFeedbackRoute: TeacherRoute = async ctx => {
    const path = ctx.pathname.replace(/(.)\/$/, "$1"), method = ctx.request.method;
    const teacherFeedback = /^\/api\/teacher\/students\/([^/]+)\/feedback$/.exec(path);
    if (teacherFeedback && method === "GET") {
        let linkId: string;
        try { linkId = decodeURIComponent(teacherFeedback[1]); } catch { return ctx.json({ error: "Student not found", code: "not_found" }, 404); }
        return teacherGet(ctx, linkId);
    }
    if (path === "/api/teacher/feedback" && method === "POST") return teacherSend(ctx);
    if (path === "/api/student/feedback" && method === "GET") return studentGet(ctx);
    if (path === "/api/student/feedback" && method === "POST") return studentReply(ctx);
    if (path === "/api/student/feedback/read" && method === "POST") return studentRead(ctx);
    return null;
};
