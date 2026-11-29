import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import type { Env } from "./env";
import { openChallengeCount, purgeChallengeData, recordChallengeResult, teacherChallengesRoute } from "./teacherChallenges";
import type { TeacherCtx } from "./teacherRoutes";

let client: Client;
const DAY = 86_400_000;
const text = { kind: "text", title: "Warm up", payload: { text: "the quick brown fox" }, audience: "all", targetLinkIds: [] };

// Minimal stand-ins for tables owned by other migrations.
beforeAll(async () => {
    client = createClient({ url: "file::memory:" });
    await client.executeMultiple(`create table "user" (id text primary key, name text);
        create table teacher_profile (user_id text primary key);
        create table teacher_link (id text primary key, teacher_id text, student_id text, status text, nickname text, requested_at integer default 0);`);
    await client.executeMultiple(readFileSync(new URL("../../../db/account-migrations/0011_teacher_challenges.sql", import.meta.url), "utf8"));
});
afterAll(() => client.close());
beforeEach(async () => {
    for (const t of ["challenge", "challenge_target", "challenge_result", "teacher_link", "teacher_profile", "user"]) await client.execute(`delete from ${t}`);
    await client.batch([
        `insert into "user" values ('t1','Teacher One'),('t2','Teacher Two'),('s1','Sam'),('s2','Alex'),('s3','Robin'),('s4','Other')`,
        `insert into teacher_profile values ('t1'),('t2')`,
        `insert into teacher_link (id, teacher_id, student_id, status, nickname, requested_at) values ('l1','t1','s1','active',null,1),('l2','t1','s2','active','Lex',2),('l3','t1','s3','paused',null,3),('lx','t2','s4','active',null,4)`,
    ], "write");
});

async function call(user: string, method: string, path: string, body?: unknown) {
    const ctx: TeacherCtx = {
        request: new Request(`http://x${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) }), pathname: path.split("?")[0], client, env: {} as Env,
        user: { id: user, name: user, email: `${user}@x.com` },
        json: (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } }),
    };
    const res = await teacherChallengesRoute(ctx);
    return res ? { status: res.status, body: await res.json() as any } : null;
}
const make = async (extra: object = {}, user = "t1") => (await call(user, "POST", "/api/teacher/challenges", { ...text, ...extra }))!.body.challenge;
const session = (id: string, wpm: number, accuracy: number, timestamp = Date.now()) => ({ id, wpm, accuracy, timestamp });

test("ignores unrelated paths", async () => {
    expect(await call("t1", "GET", "/api/teacher/roster")).toBeNull();
    expect(await call("t1", "GET", "/api/teacher/challenges/a/b")).toBeNull();
});

test("requires a teacher profile", async () => {
    const r = await call("s1", "GET", "/api/teacher/challenges");
    expect(r!.status).toBe(403);
    expect(r!.body.code).toBe("not_teacher");
});

test("create, list (trailing slash) and detail", async () => {
    const r = await call("t1", "POST", "/api/teacher/challenges/", { ...text, targetWpm: 40, targetAccuracy: 95, dueAt: Date.now() + DAY, instructions: " go " });
    expect(r!.status).toBe(201);
    expect(r!.body.challenge).toMatchObject({ title: "Warm up", instructions: "go", status: "active", targetWpm: 40, targetAccuracy: 95, payload: { text: "the quick brown fox" }, targetLinkIds: [] });
    const list = await call("t1", "GET", "/api/teacher/challenges/");
    expect(list!.body.challenges).toHaveLength(1);
    const detail = await call("t1", "GET", `/api/teacher/challenges/${r!.body.challenge.id}/`);
    expect(detail!.body.results.map((x: any) => [x.linkId, x.displayName, x.completed])).toEqual([["l1", "Sam", false], ["l2", "Lex", false]]);
});

test("ownership isolation between teachers", async () => {
    const c = await make();
    expect((await call("t2", "GET", "/api/teacher/challenges"))!.body.challenges).toEqual([]);
    expect((await call("t2", "GET", `/api/teacher/challenges/${c.id}`))!.status).toBe(404);
    expect((await call("t2", "PATCH", `/api/teacher/challenges/${c.id}`, { title: "x" }))!.status).toBe(404);
    expect((await call("t2", "DELETE", `/api/teacher/challenges/${c.id}`))!.status).toBe(404);
    expect((await call("t1", "GET", `/api/teacher/challenges/${c.id}`))!.status).toBe(200);
});

test("selected audience rejects foreign, unknown and empty link ids", async () => {
    for (const ids of [["lx"], ["l1", "nope"], []]) {
        const r = await call("t1", "POST", "/api/teacher/challenges", { ...text, audience: "selected", targetLinkIds: ids });
        expect(r!.status).toBe(400);
        expect(r!.body.code).toBe("invalid");
    }
    const ok = await make({ audience: "selected", targetLinkIds: ["l2", "l3", "l2"] });
    expect(ok.targetLinkIds).toEqual(["l2", "l3"]);
    const detail = await call("t1", "GET", `/api/teacher/challenges/${ok.id}`);
    expect(detail!.body.results.map((x: any) => x.linkId)).toEqual(["l2", "l3"]);
});

test("validation", async () => {
    const bad = async (extra: object) => (await call("t1", "POST", "/api/teacher/challenges", { ...text, ...extra }))!.status;
    expect(await bad({ title: "" })).toBe(400);
    expect(await bad({ title: "x".repeat(81) })).toBe(400);
    expect(await bad({ instructions: "x".repeat(1001) })).toBe(400);
    expect(await bad({ kind: "nope" })).toBe(400);
    expect(await bad({ payload: { text: "\u4e2d\u6587" } })).toBe(400);
    expect(await bad({ payload: { text: "a".repeat(2001) } })).toBe(400);
    expect(await bad({ kind: "words", payload: { dictionary: "english-1k", wordCount: 4 } })).toBe(400);
    expect(await bad({ kind: "words", payload: { dictionary: "english-1k", wordCount: 501 } })).toBe(400);
    expect(await bad({ kind: "words", payload: { dictionary: "../x", wordCount: 20 } })).toBe(400);
    expect(await bad({ kind: "time", payload: { dictionary: "english-1k", seconds: 14 } })).toBe(400);
    expect(await bad({ kind: "time", payload: { dictionary: "english-1k", seconds: 601 } })).toBe(400);
    expect(await bad({ targetWpm: 0 })).toBe(400);
    expect(await bad({ targetWpm: 401 })).toBe(400);
    expect(await bad({ targetAccuracy: 101 })).toBe(400);
    expect(await bad({ dueAt: Date.now() - 1000 })).toBe(400);
    expect(await bad({ audience: "everyone" })).toBe(400);
    expect(await bad({ kind: "words", payload: { dictionary: "english-1k", wordCount: 5 } })).toBe(201);
    expect(await bad({ kind: "time", payload: { dictionary: "english-1k", seconds: 600 } })).toBe(201);
    expect((await call("t1", "POST", "/api/teacher/challenges", undefined))!.status).toBe(400);
});

test("text is cleaned to typeable ASCII", async () => {
    const c = await make({ payload: { text: "\u201Chello\u201D\n  world" } });
    expect(c.payload.text).toBe('"hello" world');
});

test("max 100 active challenges, closing frees a slot", async () => {
    const now = Date.now();
    const rows = Array.from({ length: 100 }, (_, i) => ({ sql: `insert into challenge values (?, 't1', 't', '', 'text', '{"text":"a"}', null, null, null, 'all', 'active', ?, ?)`, args: [`c${i}`, now, now] }));
    await client.batch(rows, "write");
    const full = await call("t1", "POST", "/api/teacher/challenges", text);
    expect(full!.status).toBe(402);
    expect((await call("t1", "POST", "/api/teacher/challenges", { ...text, status: "draft" }))!.status).toBe(201);
    expect((await call("t1", "PATCH", "/api/teacher/challenges/c0", { status: "closed" }))!.body.challenge.status).toBe("closed");
    expect((await call("t1", "POST", "/api/teacher/challenges", text))!.status).toBe(201);
});

test("patch merges, replaces targets, and tolerates an elapsed dueAt when unchanged", async () => {
    const c = await make({ audience: "selected", targetLinkIds: ["l1"], dueAt: Date.now() + DAY });
    await client.execute({ sql: `update challenge set due_at = ? where id = ?`, args: [Date.now() - 1000, c.id] });
    const r = await call("t1", "PATCH", `/api/teacher/challenges/${c.id}`, { title: "New", targetLinkIds: ["l2"] });
    expect(r!.status).toBe(200);
    expect(r!.body.challenge).toMatchObject({ title: "New", targetLinkIds: ["l2"], audience: "selected" });
    expect((await call("t1", "PATCH", `/api/teacher/challenges/${c.id}`, { dueAt: Date.now() - 5 }))!.status).toBe(400);
    expect((await call("t1", "PATCH", `/api/teacher/challenges/${c.id}`, { targetLinkIds: ["lx"] }))!.status).toBe(400);
    const all = await call("t1", "PATCH", `/api/teacher/challenges/${c.id}`, { audience: "all", dueAt: null });
    expect(all!.body.challenge).toMatchObject({ audience: "all", targetLinkIds: [], dueAt: null });
});

test("delete cascades targets and results", async () => {
    const c = await make({ audience: "selected", targetLinkIds: ["l1"] });
    await recordChallengeResult(client, "l1", c.id, session("a", 50, 99));
    expect((await call("t1", "DELETE", `/api/teacher/challenges/${c.id}`))!.body).toEqual({ ok: true });
    for (const t of ["challenge", "challenge_target", "challenge_result"]) expect((await client.execute(`select * from ${t}`)).rows).toHaveLength(0);
});

test("recordChallengeResult is idempotent and drives detail results", async () => {
    const c = await make({ targetWpm: 40, targetAccuracy: 95 });
    await recordChallengeResult(client, "l1", c.id, session("a", 30, 99, 1000));
    await recordChallengeResult(client, "l1", c.id, session("a", 30, 99, 1000));
    await recordChallengeResult(client, "l1", c.id, session("a", 90, 100, 1000));
    expect((await client.execute(`select * from challenge_result`)).rows).toHaveLength(1);
    const row = (await call("t1", "GET", `/api/teacher/challenges/${c.id}`))!.body.results;
    expect(row[0]).toMatchObject({ linkId: "l1", completed: true, bestWpm: 30, bestAccuracy: 99, metTarget: false, completedAt: 1000 });
    expect(row[1]).toMatchObject({ linkId: "l2", completed: false, bestWpm: null, metTarget: false, completedAt: null });
});

test("target must be met by the same session", async () => {
    const c = await make({ targetWpm: 40, targetAccuracy: 95 });
    await recordChallengeResult(client, "l1", c.id, session("fast", 60, 80));
    await recordChallengeResult(client, "l1", c.id, session("clean", 30, 100));
    let row = (await call("t1", "GET", `/api/teacher/challenges/${c.id}`))!.body.results[0];
    expect(row).toMatchObject({ bestWpm: 60, bestAccuracy: 100, metTarget: false });
    await recordChallengeResult(client, "l1", c.id, session("both", 45, 96));
    row = (await call("t1", "GET", `/api/teacher/challenges/${c.id}`))!.body.results[0];
    expect(row.metTarget).toBe(true);
    const noTarget = await make();
    await recordChallengeResult(client, "l2", noTarget.id, session("z", 1, 1));
    expect((await call("t1", "GET", `/api/teacher/challenges/${noTarget.id}`))!.body.results[1].metTarget).toBe(true);
});

test("results ignored when not addressed, challenge inactive, or link not active", async () => {
    const sel = await make({ audience: "selected", targetLinkIds: ["l2"] });
    const closed = await make({ status: "closed" });
    const draft = await make({ status: "draft" });
    const foreign = await make({}, "t2");
    const open = await make();
    await recordChallengeResult(client, "l1", sel.id, session("a", 50, 99)); // not targeted
    await recordChallengeResult(client, "l1", closed.id, session("b", 50, 99));
    await recordChallengeResult(client, "l1", draft.id, session("c", 50, 99));
    await recordChallengeResult(client, "l1", foreign.id, session("d", 50, 99)); // other teacher's challenge
    await recordChallengeResult(client, "l3", open.id, session("e", 50, 99)); // paused link
    await recordChallengeResult(client, "l1", "missing", session("f", 50, 99));
    expect((await client.execute(`select * from challenge_result`)).rows).toHaveLength(0);
    await recordChallengeResult(client, "l2", sel.id, session("g", 50, 99));
    expect((await client.execute(`select * from challenge_result`)).rows).toHaveLength(1);
});

test("student list derives todo / done / overdue and only active matching challenges", async () => {
    const todo = await make({ title: "todo", dueAt: Date.now() + DAY });
    const done = await make({ title: "done", targetWpm: 20 });
    const late = await make({ title: "late", dueAt: Date.now() + DAY });
    await make({ title: "closed", status: "closed" });
    await make({ title: "draft", status: "draft" });
    await make({ title: "other", audience: "selected", targetLinkIds: ["l2"] });
    await make({ title: "foreign" }, "t2");
    await client.execute({ sql: `update challenge set due_at = ? where id = ?`, args: [Date.now() - 1000, late.id] });
    await recordChallengeResult(client, "l1", done.id, session("s", 33, 90));
    const r = await call("s1", "GET", "/api/student/challenges/");
    const byTitle = Object.fromEntries(r!.body.challenges.map((c: any) => [c.title, c]));
    expect(Object.keys(byTitle).sort()).toEqual(["done", "late", "todo"]);
    expect(byTitle.todo).toMatchObject({ id: todo.id, state: "todo", bestWpm: null, metTarget: false });
    expect(byTitle.late.state).toBe("overdue");
    expect(byTitle.done).toMatchObject({ state: "done", bestWpm: 33, bestAccuracy: 90, metTarget: true });
    // a done challenge stays done after its due date passes
    await client.execute({ sql: `update challenge set due_at = ? where id = ?`, args: [Date.now() - 1000, done.id] });
    expect((await call("s1", "GET", "/api/student/challenges"))!.body.challenges.find((c: any) => c.title === "done").state).toBe("done");
    expect((await call("s2", "GET", "/api/student/challenges"))!.body.challenges.map((c: any) => c.title).sort()).toEqual(["done", "late", "other", "todo"]);
});

test("student with no active link gets an empty list", async () => {
    await make();
    expect((await call("s3", "GET", "/api/student/challenges"))!.body.challenges).toEqual([]); // paused
    expect((await call("t1", "GET", "/api/student/challenges"))!.body.challenges).toEqual([]); // no link
    expect((await call("s1", "POST", "/api/student/challenges", {}))!.status).toBe(405);
});

test("openChallengeCount counts addressed, not-done active challenges", async () => {
    const a = await make();
    await make({ dueAt: Date.now() + DAY });
    await make({ audience: "selected", targetLinkIds: ["l2"] });
    await make({ status: "closed" });
    expect(await openChallengeCount(client, "l1")).toBe(2);
    expect(await openChallengeCount(client, "l2")).toBe(3);
    expect(await openChallengeCount(client, "l3")).toBe(0);
    await recordChallengeResult(client, "l1", a.id, session("x", 10, 10));
    expect(await openChallengeCount(client, "l1")).toBe(1);
});

test("purgeChallengeData removes only that link's data", async () => {
    const c = await make({ audience: "selected", targetLinkIds: ["l1", "l2"] });
    await recordChallengeResult(client, "l1", c.id, session("a", 10, 10));
    await recordChallengeResult(client, "l2", c.id, session("b", 10, 10));
    await purgeChallengeData(client, "l1");
    expect((await client.execute(`select link_id from challenge_result`)).rows.map(r => r.link_id)).toEqual(["l2"]);
    expect((await client.execute(`select link_id from challenge_target`)).rows.map(r => r.link_id)).toEqual(["l2"]);
});
