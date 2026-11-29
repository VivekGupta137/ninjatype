import type { Client } from "@libsql/client";
import type { RosterEntry, TeacherSummary } from "../../lib/teacher/types";
import { unreadFromStudents } from "./teacherFeedback";

export const DAY_MS = 86_400_000;
const round1 = (n: number) => Math.round(n * 10) / 10;
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Class-wide count of challenges due soon. Hook for the lead to wire to the challenges module. */
/** Active challenges of this teacher that are due within the next 7 days. */
export async function challengesDueCount(client: Client, teacherId: string, now = Date.now()): Promise<number> {
    try {
        const rs = await client.execute({ sql: `select count(*) as n from challenge where teacher_id = ? and status = 'active' and due_at is not null and due_at between ? and ?`, args: [teacherId, now, now + 7 * 86_400_000] });
        return Number(rs.rows[0]?.n ?? 0);
    } catch { return 0; /* challenge migration not applied */ }
}

/** Roster rows for a teacher. `linkId` limits to one link of any status; otherwise live links (pending/active/paused). */
export async function rosterEntries(client: Client, teacherId: string, now: number, linkId?: string): Promise<RosterEntry[]> {
    const filter = linkId ? `l.id = ?` : `l.status in ('pending','active','paused')`;
    const links = await client.execute({
        sql: `select l.id, l.student_id, l.status, l.group_label, l.nickname, l.share_enabled, l.requested_at, l.accepted_at, u.name as student_name
              from teacher_link l left join "user" u on u.id = l.student_id
              where l.teacher_id = ? and ${filter} order by l.requested_at asc, l.id asc`,
        args: linkId ? [teacherId, linkId] : [teacherId],
    });
    if (!links.rows.length) return [];
    const w1 = now - 7 * DAY_MS, w2 = now - 14 * DAY_MS;
    const stats = await client.execute({
        sql: `select s.link_id, count(*) as total, max(s.ts) as last_ts,
                avg(json_extract(s.data,'$.wpm')) as avg_wpm, max(json_extract(s.data,'$.wpm')) as best_wpm, avg(json_extract(s.data,'$.accuracy')) as avg_acc,
                sum(case when s.ts >= ? then 1 else 0 end) as n7,
                avg(case when s.ts >= ? then json_extract(s.data,'$.wpm') end) as wpm_last7,
                avg(case when s.ts >= ? and s.ts < ? then json_extract(s.data,'$.wpm') end) as wpm_prev7
              from teacher_session s join teacher_link l on l.id = s.link_id where l.teacher_id = ? group by s.link_id`,
        args: [w1, w1, w2, w1, teacherId],
    });
    const byLink = new Map(stats.rows.map(r => [String(r.link_id), r]));
    const unread = await unreadFromStudents(client, teacherId);
    return links.rows.map(r => {
        const id = String(r.id), s = byLink.get(id);
        const last7 = num(s?.wpm_last7), prev7 = num(s?.wpm_prev7);
        const nickname = r.nickname ? String(r.nickname) : null;
        return {
            linkId: id, studentUserId: String(r.student_id),
            displayName: nickname || (r.student_name ? String(r.student_name) : "Student"),
            nickname, groupLabel: r.group_label ? String(r.group_label) : null,
            status: String(r.status) as RosterEntry["status"], shareEnabled: Number(r.share_enabled) === 1,
            requestedAt: Number(r.requested_at), acceptedAt: num(r.accepted_at),
            lastSessionAt: num(s?.last_ts), sessions7d: Number(s?.n7 ?? 0), sessionsTotal: Number(s?.total ?? 0),
            avgWpm: s ? round1(Number(s.avg_wpm)) : null, bestWpm: s ? round1(Number(s.best_wpm)) : null, avgAccuracy: s ? round1(Number(s.avg_acc)) : null,
            trendPct: last7 !== null && prev7 !== null && prev7 > 0 ? round1(((last7 - prev7) / prev7) * 100) : null,
            unreadFromStudent: unread.get(id) ?? 0,
        };
    });
}

export async function teacherSummary(client: Client, teacherId: string, now: number): Promise<TeacherSummary> {
    const counts = await client.execute({ sql: `select status, count(*) as n from teacher_link where teacher_id = ? and status in ('pending','active') group by status`, args: [teacherId] });
    const n = (status: string) => Number(counts.rows.find(r => r.status === status)?.n ?? 0);
    const w1 = now - 7 * DAY_MS;
    const week = await client.execute({
        sql: `select count(distinct s.link_id) as active, avg(json_extract(s.data,'$.wpm')) as wpm, avg(json_extract(s.data,'$.accuracy')) as acc, sum(json_extract(s.data,'$.duration')) as secs
              from teacher_session s join teacher_link l on l.id = s.link_id where l.teacher_id = ? and l.status = 'active' and s.ts >= ?`,
        args: [teacherId, w1],
    });
    const days = await client.execute({
        sql: `select date(s.ts / 1000, 'unixepoch') as day, avg(json_extract(s.data,'$.wpm')) as wpm
              from teacher_session s join teacher_link l on l.id = s.link_id where l.teacher_id = ? and l.status = 'active' and s.ts >= ? group by day order by day asc`,
        args: [teacherId, now - 30 * DAY_MS],
    });
    const w = week.rows[0];
    return {
        activeThisWeek: Number(w?.active ?? 0), students: n("active"), pending: n("pending"),
        avgWpm: w?.wpm == null ? null : round1(Number(w.wpm)), avgAccuracy: w?.acc == null ? null : round1(Number(w.acc)),
        challengesDue: await challengesDueCount(client, teacherId),
        practiceMinutes7d: Math.round(Number(w?.secs ?? 0) / 60),
        wpmByDay: days.rows.map(r => ({ day: String(r.day), wpm: round1(Number(r.wpm)) })),
    };
}

/** Quote a CSV cell and neutralise spreadsheet formula injection (leading = + - @ and control chars). */
export function csvCell(value: string | number | null): string {
    let s = value === null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rosterCsv(rows: RosterEntry[]): string {
    const head = ["name", "group", "status", "sessions", "avgWpm", "bestWpm", "avgAccuracy", "lastActive"];
    const lines = rows.map(r => [r.displayName, r.groupLabel, r.status, r.sessionsTotal, r.avgWpm, r.bestWpm, r.avgAccuracy, r.lastSessionAt ? new Date(r.lastSessionAt).toISOString().slice(0, 10) : null].map(csvCell).join(","));
    return [head.join(","), ...lines].join("\r\n") + "\r\n";
}
