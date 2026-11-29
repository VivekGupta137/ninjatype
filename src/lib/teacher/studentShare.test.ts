import { expect, test } from "bun:test";
import type { TypingSession } from "@/store/history";
import { backfillSince, batches, canForward, cleanJoinCode, isShared, markSent, parseSentRecord, pendingSessions, recordFor, SENT_CAP } from "./studentShare";
import type { StudentLink } from "./types";

const s = (id: string, timestamp: number): TypingSession => ({ id, timestamp, wpm: 40, cpm: 200, accuracy: 97, errors: 2, duration: 30, mode: "time" });
const link = (over: Partial<StudentLink> = {}): StudentLink => ({ linkId: "L1", status: "active", teacherName: "Ms. Rivera", school: null, shareEnabled: true, requestedAt: 1, acceptedAt: 2, limited: false, unreadFeedback: 0, openChallenges: 0, ...over });

test("backfill ranges map to a cutoff", () => {
    expect(backfillSince("all", 1_000_000_000)).toBe(0);
    expect(backfillSince("none", 1_000_000_000)).toBe(1_000_000_000);
    expect(backfillSince("30", 100 * 86_400_000)).toBe(70 * 86_400_000);
    expect(backfillSince("90", 100 * 86_400_000)).toBe(10 * 86_400_000);
});

test("pending sessions honour range, skip sent ids, and are oldest first", () => {
    const rec = { linkId: "L1", since: 100, ids: ["c"] };
    const out = pendingSessions([s("a", 300), s("b", 50), s("c", 200), s("d", 150)], rec);
    expect(out.map(x => x.id)).toEqual(["d", "a"]);
});

test("legacy sessions without an id get a stable one", () => {
    const legacy = { ...s("x", 500), id: undefined };
    const [first] = pendingSessions([legacy], { linkId: "L1", since: 0, ids: [] });
    expect(first.id).toBeTruthy();
    expect(markSent({ linkId: "L1", since: 0, ids: [] }, [first]).ids).toEqual([first.id!]);
});

test("a different teacher link resets the record to new sessions only", () => {
    const old = { linkId: "L1", since: 0, ids: ["a"] };
    expect(recordFor(old, "L1", 9)).toBe(old);
    expect(recordFor(old, "L2", 9)).toEqual({ linkId: "L2", since: 9, ids: [] });
    expect(recordFor(null, "L2", 9).since).toBe(9);
});

test("batches split at the limit and sent ids are capped", () => {
    expect(batches(Array.from({ length: 450 }, (_, i) => i)).map(b => b.length)).toEqual([200, 200, 50]);
    const many = Array.from({ length: SENT_CAP + 10 }, (_, i) => s(`id${i}`, i));
    const rec = markSent({ linkId: "L", since: 0, ids: [] }, many);
    expect(rec.ids).toHaveLength(SENT_CAP);
    expect(rec.ids.at(-1)).toBe(`id${SENT_CAP + 9}`);
});

test("only active, sharing links forward sessions", () => {
    expect(canForward(link())).toBe(true);
    expect(canForward(link({ shareEnabled: false }))).toBe(false);
    expect(canForward(link({ status: "pending" }))).toBe(false);
    expect(canForward(link({ status: "paused" }))).toBe(false);
    expect(canForward(null)).toBe(false);
});

test("isShared needs sharing on and the session inside the range", () => {
    const rec = { linkId: "L1", since: 100, ids: [] };
    expect(isShared(rec, link(), s("a", 200))).toBe(true);
    expect(isShared(rec, link(), s("a", 50))).toBe(false);
    expect(isShared({ ...rec, ids: ["a"] }, link(), s("a", 50))).toBe(true);
    expect(isShared(rec, link({ shareEnabled: false }), s("a", 200))).toBe(false);
    expect(isShared(null, link(), s("a", 200))).toBe(false);
});

test("sent record parsing tolerates garbage", () => {
    expect(parseSentRecord(null)).toBeNull();
    expect(parseSentRecord("{nope")).toBeNull();
    expect(parseSentRecord('{"linkId":"L","since":1,"ids":["a",3]}')).toEqual({ linkId: "L", since: 1, ids: ["a"] });
});

test("join codes are uppercased and cleaned", () => {
    expect(cleanJoinCode(" abcd-2345 xyz")).toBe("ABCD2345");
});
