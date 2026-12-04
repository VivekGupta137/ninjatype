import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import { JOIN_CODE_ALPHABET } from "../../lib/teacher/types";
import type { Env } from "./env";
import { csvCell } from "./teacherCoreStats";
import { newJoinCode, reconcileLinks, studentLinkFor, teacherCoreRoute, teacherMe } from "./teacher";
import type { TeacherCtx } from "./teacherRoutes";

const env = {} as Env;
let client: Client;
// A private file DB: `file::memory:` is shared by every test file in the process and would collide with account.test.ts.
const dbDir = mkdtempSync(join(tmpdir(), "teacher-core-"));
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeAll(async () => {
    client = createClient({ url: `file:${join(dbDir, "db.sqlite")}` });
    await client.executeMultiple(`create table "user" ("id" text primary key, "name" text not null, "email" text not null);`);
    // Apply this feature's migrations (0009 and any sibling teacher migrations merged later).
    const dir = new URL("../../../db/account-migrations/", import.meta.url);
    for (const f of readdirSync(dir).filter(n => /^00(09|1\d)_teacher/.test(n)).sort()) await client.executeMultiple(readFileSync(new URL(f, dir), "utf8"));
});
afterAll(() => { client.close(); rmSync(dbDir, { recursive: true, force: true }); });

const uid = (() => { let n = 0; return () => `u${++n}`; })();
async function mkUser(name: string) {
    const id = uid();
    await client.execute({ sql: `insert into "user" (id, name, email) values (?, ?, ?)`, args: [id, name, `${id}@secret.example`] });
    return { id, name, email: `${id}@secret.example` };
}
type U = Awaited<ReturnType<typeof mkUser>>;
async function api(user: U, method: string, path: string, payload?: unknown) {
    const ctx: TeacherCtx = { request: new Request(`http://x${path}`, { method, body: payload === undefined ? undefined : JSON.stringify(payload) }), pathname: new URL(`http://x${path}`).pathname, client, env, user, json };
    const res = await teacherCoreRoute(ctx);
    if (!res) return { status: 0, body: null as any, res: null };
    const type = res.headers.get("content-type") ?? "";
    return { status: res.status, body: type.includes("json") ? ((await res.json()) as any) : await res.text(), res };
}
async function mkTeacher(name: string, autoAccept = false) {
    const t = await mkUser(name);
    const created = await api(t, "POST", "/api/teacher", { displayName: name });
    if (autoAccept) await api(t, "PATCH", "/api/teacher", { autoAccept: true });
    return { t, code: created.body.teacher.joinCode as string };
}
const session = (id: string, ts: number, wpm = 50) => ({ id, timestamp: ts, wpm, cpm: wpm * 5, accuracy: 96, errors: 1, duration: 60, mode: "time" });

test("join code uses the safe alphabet and length 8", () => {
    for (let i = 0; i < 50; i++) {
        const c = newJoinCode();
        expect(c).toHaveLength(8);
        expect([...c].every(ch => JOIN_CODE_ALPHABET.includes(ch))).toBe(true);
    }
});

test("teacher profile create/get/patch/rotate; non-teacher gets not_teacher", async () => {
    const u = await mkUser("Ms Plain");
    expect((await api(u, "GET", "/api/teacher")).body).toMatchObject({ code: "not_teacher" });
    expect(await teacherMe(client, env, u)).toBeNull();
    const created = await api(u, "POST", "/api/teacher/", { displayName: "Ms Plain", school: "Oak" });
    expect(created.status).toBe(201);
    expect(created.body.teacher).toMatchObject({ displayName: "Ms Plain", school: "Oak", plan: "free", studentLimit: 3, used: 0, autoAccept: false });
    expect((await api(u, "POST", "/api/teacher", { displayName: "" })).status).toBe(200); // idempotent
    expect((await api(u, "PATCH", "/api/teacher", { autoAccept: true })).body.teacher.autoAccept).toBe(true);
    expect((await api(u, "PATCH", "/api/teacher", { displayName: "" })).status).toBe(400);
    const rotated = await api(u, "POST", "/api/teacher/code/rotate");
    expect(rotated.body.joinCode).not.toBe(created.body.teacher.joinCode);
    expect(await teacherMe(client, env, u)).toEqual({ enabled: true, plan: "free", studentLimit: 3, used: 0 });
});

test("join flow: preview, pending, approve, never exposes email, unknown routes fall through", async () => {
    const { t, code } = await mkTeacher("Mr Join");
    const s = await mkUser("Sam");
    expect((await api(s, "POST", "/api/student/join/preview", { code: code.toLowerCase() })).body).toEqual({ teacher: { displayName: "Mr Join", school: null } });
    expect((await api(s, "POST", "/api/student/join", { code: "ZZZZZZZZ" })).body.code).toBe("invalid_code");
    expect((await api(s, "POST", "/api/student/join", { code: "abc" })).body.code).toBe("invalid_code");
    const joined = await api(s, "POST", "/api/student/join", { code });
    expect(joined.body.link).toMatchObject({ status: "pending", teacherName: "Mr Join", shareEnabled: false, limited: false });
    const roster = (await api(t, "GET", "/api/teacher/roster")).body.students;
    expect(roster).toHaveLength(1);
    expect(roster[0]).toMatchObject({ displayName: "Sam", status: "pending", studentUserId: s.id });
    expect(JSON.stringify(roster)).not.toContain("secret.example");
    const approved = await api(t, "PATCH", `/api/teacher/links/${roster[0].linkId}`, { action: "approve", nickname: "Sammy", groupLabel: "Period 2" });
    expect(approved.body.student).toMatchObject({ status: "active", displayName: "Sammy", groupLabel: "Period 2" });
    expect((await api(t, "GET", "/api/teacher")).body.teacher.used).toBe(1);
    expect((await api(s, "GET", "/api/student/teacher")).body.link.status).toBe("active");
    expect((await studentLinkFor(client, s.id))?.status).toBe("active");
    expect((await api(t, "PATCH", `/api/teacher/links/${roster[0].linkId}`, { nickname: "x".repeat(41) })).status).toBe(400);
    expect((await api(s, "GET", "/api/student/nothing")).status).toBe(0);
    expect((await api(s, "DELETE", "/api/teacher/roster")).status).toBe(0);
});

test("cannot join own code; auto-accept activates immediately", async () => {
    const { t, code } = await mkTeacher("Self", true);
    expect((await api(t, "POST", "/api/student/join", { code })).body.code).toBe("invalid_code");
    const s = await mkUser("Auto");
    expect((await api(s, "POST", "/api/student/join", { code })).body.link.status).toBe("active");
});

test("switching teachers ends and purges the old link; new link row each time", async () => {
    const a = await mkTeacher("Teacher A", true), b = await mkTeacher("Teacher B", true);
    const s = await mkUser("Switcher");
    await api(s, "POST", "/api/student/join", { code: a.code });
    await api(s, "POST", "/api/student/share", { enabled: true, backfillSince: 0 });
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("s1", Date.now())] })).body.accepted).toBe(1);
    const oldLink = (await api(a.t, "GET", "/api/teacher/roster")).body.students[0].linkId;
    await api(s, "POST", "/api/student/join", { code: b.code });
    expect((await api(a.t, "GET", "/api/teacher/roster")).body.students).toHaveLength(0);
    const old = await client.execute({ sql: `select status, ended_by from teacher_link where id = ?`, args: [oldLink] });
    expect(old.rows[0]).toMatchObject({ status: "left", ended_by: "student" });
    expect((await client.execute({ sql: `select count(*) as n from teacher_session where link_id = ?`, args: [oldLink] })).rows[0].n).toBe(0);
    const bRoster = (await api(b.t, "GET", "/api/teacher/roster")).body.students;
    expect(bRoster).toHaveLength(1);
    expect(bRoster[0].linkId).not.toBe(oldLink);
    // rejoin same teacher creates yet another row
    await api(s, "POST", "/api/student/join", { code: b.code });
    expect((await client.execute({ sql: `select count(*) as n from teacher_link where student_id = ?`, args: [s.id] })).rows[0].n).toBe(3);
});

test("limit: pending does not use seats; approve at limit is 402; joining beyond limit stays pending with limited=true", async () => {
    const { t, code } = await mkTeacher("Limited");
    const students: U[] = [];
    for (let i = 0; i < 4; i++) { const s = await mkUser(`L${i}`); students.push(s); await api(s, "POST", "/api/student/join", { code }); }
    expect((await api(t, "GET", "/api/teacher")).body.teacher.used).toBe(0);
    const roster = (await api(t, "GET", "/api/teacher/roster")).body.students;
    for (const r of roster.slice(0, 3)) expect((await api(t, "PATCH", `/api/teacher/links/${r.linkId}`, { action: "approve" })).status).toBe(200);
    const over = await api(t, "PATCH", `/api/teacher/links/${roster[3].linkId}`, { action: "approve" });
    expect(over.status).toBe(402);
    expect(over.body.code).toBe("limit_reached");
    const late = await mkUser("Late");
    const joined = await api(late, "POST", "/api/student/join", { code });
    expect(joined.body.link).toMatchObject({ status: "pending" });
    expect((await studentLinkFor(client, late.id, env))?.limited).toBe(true);
    expect((await api(t, "GET", "/api/teacher")).body.teacher.used).toBe(3);
    // declining frees nothing but sets removed
    expect((await api(t, "PATCH", `/api/teacher/links/${roster[3].linkId}`, { action: "decline" })).body.student.status).toBe("removed");
});

test("reconcileLinks pauses newest beyond the limit and un-pauses oldest when capacity returns", async () => {
    const { t, code } = await mkTeacher("Lapse", true);
    for (let i = 0; i < 3; i++) { const s = await mkUser(`P${i}`); await api(s, "POST", "/api/student/join", { code }); await new Promise(r => setTimeout(r, 3)); }
    await reconcileLinks(client, t.id, 1);
    const status = async () => (await client.execute({ sql: `select status from teacher_link where teacher_id = ? order by accepted_at asc, id asc`, args: [t.id] })).rows.map(r => r.status);
    expect(await status()).toEqual(["active", "paused", "paused"]);
    await reconcileLinks(client, t.id, 2);
    expect(await status()).toEqual(["active", "active", "paused"]);
    await reconcileLinks(client, t.id, 3);
    expect(await status()).toEqual(["active", "active", "active"]);
});

test("session sharing: gated by share toggle and share_since; challenge sessions bypass; idempotent; paged", async () => {
    const { t, code } = await mkTeacher("Sessions", true);
    const s = await mkUser("Sharer");
    await api(s, "POST", "/api/student/join", { code });
    const now = Date.now();
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("a", now)] })).body.accepted).toBe(0);
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("c1", now)], challengeId: "ch1" })).body.accepted).toBe(1);
    const linkId = (await api(t, "GET", "/api/teacher/roster")).body.students[0].linkId;
    expect((await api(s, "POST", "/api/student/share", { enabled: true, backfillSince: now - 1000 })).body.link.shareEnabled).toBe(true);
    const batch = { sessions: [session("old", now - 5000), session("a", now), session("b", now - 500), { id: "bad" }] };
    expect((await api(s, "POST", "/api/student/sessions", batch)).body.accepted).toBe(2);
    expect((await api(s, "POST", "/api/student/sessions", batch)).body.accepted).toBe(2); // repeat is idempotent
    const got = await api(t, "GET", `/api/teacher/students/${linkId}/sessions`);
    expect(got.body.sessions.map((x: any) => x.id).sort()).toEqual(["a", "b", "c1"]);
    expect(got.body.more).toBe(false);
    expect((await api(t, "GET", `/api/teacher/students/${linkId}/sessions?since=${got.body.cursor}`)).body.sessions).toHaveLength(0);
    expect((await api(s, "POST", "/api/student/share", { enabled: false })).body.link.shareEnabled).toBe(false);
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("z", now)] })).body.accepted).toBe(0);
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("z2", now)], challengeId: "ch1" })).body.accepted).toBe(1);
    expect((await api(s, "POST", "/api/student/sessions", { sessions: Array.from({ length: 201 }, (_, i) => session(`x${i}`, now)) })).status).toBe(413);
});

test("roster aggregates, summary, and CSV", async () => {
    const { t, code } = await mkTeacher("Stats", true);
    const s = await mkUser("=cmd|calc");
    await api(s, "POST", "/api/student/join", { code });
    await api(s, "POST", "/api/student/share", { enabled: true, backfillSince: 0 });
    const day = 86_400_000, now = Date.now();
    await api(s, "POST", "/api/student/sessions", { sessions: [session("n1", now - day, 60), session("n2", now - 2 * day, 40), session("p1", now - 9 * day, 25)] });
    const [row] = (await api(t, "GET", "/api/teacher/roster")).body.students;
    expect(row).toMatchObject({ sessions7d: 2, sessionsTotal: 3, bestWpm: 60, avgAccuracy: 96, trendPct: 100 });
    expect(row.avgWpm).toBeCloseTo(41.7, 1);
    const { summary } = (await api(t, "GET", "/api/teacher/summary")).body;
    expect(summary).toMatchObject({ activeThisWeek: 1, students: 1, pending: 0, challengesDue: 0, practiceMinutes7d: 2, avgWpm: 50 });
    expect(summary.wpmByDay.length).toBe(3);
    const free = await api(t, "GET", "/api/teacher/export.csv");
    expect(free.status).toBe(402);
    expect(free.body.error).toBe("Teacher Premium required");
});

test("csv cells escape quotes and neutralise formulas", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+a")).toBe("'+a");
    expect(csvCell("-a")).toBe("'-a");
    expect(csvCell("@a")).toBe("'@a");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(null)).toBe("");
    expect(csvCell(12.5)).toBe("12.5");
});

test("ownership isolation between teachers", async () => {
    const a = await mkTeacher("Iso A", true), b = await mkTeacher("Iso B", true);
    const s = await mkUser("Iso S");
    await api(s, "POST", "/api/student/join", { code: a.code });
    const linkId = (await api(a.t, "GET", "/api/teacher/roster")).body.students[0].linkId;
    expect((await api(b.t, "GET", "/api/teacher/roster")).body.students).toHaveLength(0);
    expect((await api(b.t, "PATCH", `/api/teacher/links/${linkId}`, { action: "remove" })).status).toBe(404);
    expect((await api(b.t, "PATCH", `/api/teacher/links/${linkId}`, { nickname: "hax" })).status).toBe(404);
    expect((await api(b.t, "GET", `/api/teacher/students/${linkId}/sessions`)).status).toBe(404);
    expect((await api(a.t, "GET", "/api/teacher/roster")).body.students[0].nickname).toBeNull();
});

test("teacher remove blocks the student; student DELETE with purge deletes shared sessions", async () => {
    const { t, code } = await mkTeacher("Leave", true);
    const s = await mkUser("Leaver");
    await api(s, "POST", "/api/student/join", { code });
    await api(s, "POST", "/api/student/share", { enabled: true, backfillSince: 0 });
    await api(s, "POST", "/api/student/sessions", { sessions: [session("q", Date.now())] });
    const linkId = (await api(t, "GET", "/api/teacher/roster")).body.students[0].linkId;
    expect((await api(s, "DELETE", "/api/student/teacher", { purge: true })).body).toEqual({ ok: true });
    expect((await client.execute({ sql: `select count(*) as n from teacher_session where link_id = ?`, args: [linkId] })).rows[0].n).toBe(0);
    expect((await api(s, "GET", "/api/student/teacher")).body.link).toBeNull();
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("q2", Date.now())] })).status).toBe(404);
    await api(s, "POST", "/api/student/join", { code });
    const again = (await api(t, "GET", "/api/teacher/roster")).body.students[0];
    expect(again.linkId).not.toBe(linkId);
    expect((await api(t, "PATCH", `/api/teacher/links/${again.linkId}`, { action: "remove" })).body.student.status).toBe("removed");
    expect((await api(s, "GET", "/api/student/teacher")).body.link).toBeNull();
    expect((await api(s, "POST", "/api/student/sessions", { sessions: [session("q3", Date.now())] })).status).toBe(404);
});

test("join/preview are rate limited to 5 per minute per user", async () => {
    const { code } = await mkTeacher("Rate");
    const s = await mkUser("Spammer");
    for (let i = 0; i < 5; i++) expect((await api(s, "POST", "/api/student/join/preview", { code: "ZZZZZZZZ" })).body.code).toBe("invalid_code");
    const blocked = await api(s, "POST", "/api/student/join", { code });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("rate_limited");
    const other = await mkUser("Fine");
    expect((await api(other, "POST", "/api/student/join/preview", { code })).status).toBe(200);
});
