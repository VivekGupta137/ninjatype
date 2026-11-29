import { describe, expect, test } from "bun:test";
import type { StudentChallenge } from "./types";
import {
    buildChallengeMaterial, challengeRun, dueToInput, emptyDraft, groupStudentChallenges, inputToDue, judgeResult, pickWords, sendWithRetry, targetsLabel, timedWordCount, validateDraft,
} from "./challengeRun";

const base: StudentChallenge = { id: "c1", title: "T", instructions: "", kind: "text", payload: {}, targetWpm: null, targetAccuracy: null, dueAt: null, state: "todo", bestWpm: null, bestAccuracy: null, metTarget: false };
const list = ["a", "b", "c"];

describe("buildChallengeMaterial", () => {
    test("text is cleaned to typable ASCII", () => {
        const m = buildChallengeMaterial({ kind: "text", payload: { text: "Caf\u00e9  \u201Cok\u201D" } }, null);
        expect(m).toEqual({ sentence: 'Cafe "ok"', words: 2 });
    });
    test("empty text and missing word list cannot run", () => {
        expect(buildChallengeMaterial({ kind: "text", payload: { text: "  " } }, null)).toBeNull();
        expect(buildChallengeMaterial({ kind: "words", payload: { wordCount: 10 } }, null)).toBeNull();
    });
    test("words draws the requested count", () => {
        const m = buildChallengeMaterial({ kind: "words", payload: { wordCount: 12 } }, list, () => 0)!;
        expect(m.words).toBe(12);
        expect(m.sentence.split(" ")).toHaveLength(12);
        expect(m.timeLimit).toBeUndefined();
    });
    test("time sets the limit and over-provisions words", () => {
        const m = buildChallengeMaterial({ kind: "time", payload: { seconds: 30 } }, list)!;
        expect(m.timeLimit).toBe(30);
        expect(m.words).toBe(timedWordCount(30));
    });
});

test("pickWords handles empty lists and the random upper edge", () => {
    expect(pickWords([], 3)).toEqual([]);
    expect(pickWords(list, 2, () => 0.9999)).toEqual(["c", "c"]);
});

test("challengeRun marks the source and time limit", () => {
    const run = challengeRun(base, { sentence: "a b", words: 2, timeLimit: 20 });
    expect(run.source).toBe("challenge");
    expect(run.timeLimit).toBe(20);
    expect(challengeRun(base, { sentence: "a b", words: 2 }).timeLimit).toBeUndefined();
});

describe("judgeResult", () => {
    test("no targets: finishing meets it", () => expect(judgeResult(base, { wpm: 5, accuracy: 50 }).met).toBe(true));
    test("both targets must be met", () => {
        const c = { targetWpm: 40, targetAccuracy: 95 };
        expect(judgeResult(c, { wpm: 45, accuracy: 96 }).met).toBe(true);
        const v = judgeResult(c, { wpm: 45, accuracy: 90 });
        expect(v.met).toBe(false);
        expect(v.summary).toContain("Accuracy not met");
        expect(v.wpmMet).toBe(true);
    });
});

test("groupStudentChallenges sorts by due date", () => {
    const g = groupStudentChallenges([{ ...base, id: "a", dueAt: 200 }, { ...base, id: "b", dueAt: 100 }, { ...base, id: "c", state: "done" }, { ...base, id: "d", state: "overdue" }]);
    expect(g.todo.map(c => c.id)).toEqual(["b", "a"]);
    expect(g.done).toHaveLength(1);
    expect(g.overdue).toHaveLength(1);
});

test("targetsLabel", () => {
    expect(targetsLabel(base)).toBe("No target");
    expect(targetsLabel({ targetWpm: 30, targetAccuracy: 90 })).toBe("30+ WPM, 90%+ accuracy");
});

test("due date round trip uses end of local day", () => {
    const due = inputToDue("2030-05-06")!;
    expect(dueToInput(due)).toBe("2030-05-06");
    expect(new Date(due).getHours()).toBe(23);
    expect(inputToDue("")).toBeNull();
});

describe("validateDraft", () => {
    const ok = { ...emptyDraft(), title: " Warm up ", text: "hello world" };
    test("valid text draft", () => {
        const { input, errors } = validateDraft(ok, "active");
        expect(errors).toEqual({});
        expect(input).toMatchObject({ title: "Warm up", kind: "text", payload: { text: "hello world" }, status: "active", audience: "all", targetLinkIds: [] });
    });
    test("collects errors", () => {
        const { input, errors } = validateDraft({ ...emptyDraft(), kind: "text", targetWpm: "abc", audience: "selected" }, "draft");
        expect(input).toBeNull();
        expect(Object.keys(errors).sort()).toEqual(["audience", "targetWpm", "text", "title"]);
    });
    test("words and time ranges", () => {
        expect(validateDraft({ ...ok, kind: "words", wordCount: "3" }, "draft").errors.wordCount).toBeDefined();
        expect(validateDraft({ ...ok, kind: "time", seconds: "400" }, "draft").errors.seconds).toBeDefined();
        expect(validateDraft({ ...ok, kind: "time", seconds: "45", dictionary: "5k" }, "draft").input?.payload).toEqual({ dictionary: "5k", seconds: 45 });
    });
    test("selected audience keeps ids", () => {
        expect(validateDraft({ ...ok, audience: "selected", targetLinkIds: ["l1"] }, "draft").input?.targetLinkIds).toEqual(["l1"]);
    });
});

describe("sendWithRetry", () => {
    const nosleep = async () => {};
    test("retries then succeeds", async () => {
        let n = 0;
        expect(await sendWithRetry(async () => { if (++n < 3) throw new Error("x"); }, 3, 1, nosleep)).toBe(true);
        expect(n).toBe(3);
    });
    test("gives up", async () => {
        let n = 0;
        expect(await sendWithRetry(async () => { n++; throw new Error("x"); }, 2, 1, nosleep)).toBe(false);
        expect(n).toBe(2);
    });
});
