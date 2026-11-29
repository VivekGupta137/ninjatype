import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createClient, type Client } from "@libsql/client";
import type { Env } from "./env";
import { cleanFeedbackBody, purgeFeedback, teacherFeedbackRoute, unreadForStudent, unreadFromStudents } from "./teacherFeedback";
import type { TeacherCtx } from "./teacherRoutes";

const env = {} as Env;
let client: Client;
const sql = (f: string) => readFileSync(new URL(`../../../db/account-migrations/${f}`, import.meta.url), "utf8");

beforeAll(async () => {
    client = createClient({ url: "file::memory:" });
    await client.executeMultiple(sql("0012_teacher_feedback.sql"));
    await client.executeMultiple(`create table teacher_link (id text primary key, teacher_id text, student_id text, status text, requested_at integer default 0);`);
});
afterAll(() => client.close());
beforeEach(async () => {
    await client.executeMultiple(`delete from feedback; delete from teacher_link;
      insert into teacher_link (id, teacher_id, student_id, status) values ('l1','t1','s1','active'),('l2','t1','s2','active'),('l3','t1','s3','paused'),('l4','t2','s4','active'),('l5','t1','s5','pending');`);
});

const as = (id: string) => ({ id, name: id, email: `${id}@x.com` });
const call = async (userId: string, method: string, path: string, body?: unknown) => {
    const ctx: TeacherCtx = { request: new Request(`http://x${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) }), pathname: path, client, env, user: as(userId), json: (b, status = 200) => new Response(JSON.stringify(b), { status }) };
    const res = await teacherFeedbackRoute(ctx);
    return res && { status: res.status, body: (await res.json()) as any };
};

test("cleanFeedbackBody strips control chars, trims and enforces bounds", () => {
    expect(cleanFeedbackBody("  hi\u0000 there\u0007\r\nok  ", 1000)).toBe("hi there\nok");
    expect(cleanFeedbackBody("   ", 1000)).toBeNull();
    expect(cleanFeedbackBody("a".repeat(1001), 1000)).toBeNull();
    expect(cleanFeedbackBody("a".repeat(1000), 1000)).toHaveLength(1000);
    expect(cleanFeedbackBody(5, 1000)).toBeNull();
});

test("teacher sends bulk feedback to owned active links; student reads and replies", async () => {
    const sent = await call("t1", "POST", "/api/teacher/feedback/", { linkIds: ["l1", "l2", "l1"], body: " Nice work " });
    expect(sent).toEqual({ status: 200, body: { sent: 2 } });
    const mine = await call("s1", "GET", "/api/student/feedback");
    expect(mine!.body.unread).toBe(1);
    expect(mine!.body.messages[0]).toMatchObject({ author: "teacher", body: "Nice work", readAt: null, linkId: "l1" });
    expect(await unreadForStudent(client, "l1")).toBe(1);
    await call("s1", "POST", "/api/student/feedback/read");
    expect(await unreadForStudent(client, "l1")).toBe(0);
    expect(await unreadForStudent(client, "l2")).toBe(1);

    const reply = await call("s1", "POST", "/api/student/feedback", { body: "Thanks!" });
    expect(reply!.body.message).toMatchObject({ author: "student", body: "Thanks!" });
    expect((await unreadFromStudents(client, "t1")).get("l1")).toBe(1);
    expect((await unreadFromStudents(client, "t2")).size).toBe(0);
    const thread = await call("t1", "GET", "/api/teacher/students/l1/feedback");
    expect(thread!.body.messages.map((m: any) => m.author)).toEqual(["teacher", "student"]);
    expect((await unreadFromStudents(client, "t1")).size).toBe(0);
});

test("ownership: other teachers' links are not found and nothing is sent", async () => {
    expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1", "l4"], body: "x" }))!.status).toBe(404);
    expect((await call("t2", "GET", "/api/teacher/students/l1/feedback"))!.status).toBe(404);
    expect((await client.execute("select count(*) as n from feedback")).rows[0].n).toBe(0);
});

test("paused links give 403 paused; pending links are rejected; bad input 400", async () => {
    const paused = await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l3"], body: "x" });
    expect(paused).toMatchObject({ status: 403, body: { code: "paused" } });
    expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l5"], body: "x" }))!.status).toBe(404);
    expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: [], body: "x" }))!.status).toBe(400);
    expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1"], body: " " }))!.status).toBe(400);
    expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1"], body: "a".repeat(1001) }))!.body.code).toBe("invalid");
});

test("teacher is limited to 60 messages per hour; old messages do not count", async () => {
    await client.execute({ sql: `insert into feedback (id, link_id, author, body, created_at) values ('old','l1','teacher','x',?)`, args: [Date.now() - 2 * 3_600_000] });
    for (let i = 0; i < 60; i++) expect((await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1"], body: `m${i}` }))!.status).toBe(200);
    expect(await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1"], body: "one more" })).toMatchObject({ status: 429, body: { code: "rate_limited" } });
    // Another teacher is unaffected.
    expect((await call("t2", "POST", "/api/teacher/feedback", { linkIds: ["l4"], body: "hi" }))!.status).toBe(200);
});

test("student replies: 1000 chars, 20/day, active link only", async () => {
    expect((await call("s1", "POST", "/api/student/feedback", { body: "a".repeat(1001) }))!.status).toBe(400);
    for (let i = 0; i < 20; i++) expect((await call("s1", "POST", "/api/student/feedback", { body: `r${i}` }))!.status).toBe(200);
    expect((await call("s1", "POST", "/api/student/feedback", { body: "21st" }))!.status).toBe(429);
    expect((await call("s3", "POST", "/api/student/feedback", { body: "hi" }))).toMatchObject({ status: 403, body: { code: "paused" } });
    expect((await call("s5", "POST", "/api/student/feedback", { body: "hi" }))!.status).toBe(404);
    expect((await call("nobody", "GET", "/api/student/feedback"))!.body).toEqual({ messages: [], unread: 0 });
});

test("students cannot read other links; purgeFeedback removes a link's messages", async () => {
    await call("t1", "POST", "/api/teacher/feedback", { linkIds: ["l1", "l2"], body: "private" });
    expect((await call("s2", "GET", "/api/student/feedback"))!.body.messages.every((m: any) => m.linkId === "l2")).toBe(true);
    await purgeFeedback(client, "l1");
    expect((await call("s1", "GET", "/api/student/feedback"))!.body.messages).toEqual([]);
    expect((await call("s2", "GET", "/api/student/feedback"))!.body.messages).toHaveLength(1);
});

test("unrelated paths and methods return null", async () => {
    expect(await call("t1", "GET", "/api/teacher/roster")).toBeNull();
    expect(await call("t1", "GET", "/api/teacher/feedback")).toBeNull();
});
