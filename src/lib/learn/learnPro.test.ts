import { describe, expect, test } from "bun:test";
import { mergeAttempts, sanitizeAttempts, type LearnAttempt } from "./attempts";
import { dueLevels } from "./review";
import { keyTrends, lessonWeek, levelTrends } from "./progressStats";
import { weakFromLessons } from "./weakFromLessons";
import { cleanDoc, mergeLearnDocs, mergeProgress } from "../learnSync";
import { $learnProgress, resetAllLearnProgress } from "@/store/learn";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
const attempt = (id: string, dayOffset: number, extra: Partial<LearnAttempt> = {}): LearnAttempt =>
    ({ id, finger: "pointer", level: 1, mode: "letters", wpm: 20, accuracy: 97, stars: 10, at: T0 + dayOffset * DAY, ...extra });
const keys = (latency: number, errors = 0) => ({ f: { attempts: 10, errors, latencySamples: 9, totalLatencyMs: latency * 9 } });

describe("attempt log", () => {
    test("merge dedupes by id, newest first, capped", () => {
        const merged = mergeAttempts([attempt("a", 0), attempt("b", 1)], [attempt("b", 1), attempt("c", 2)], 2);
        expect(merged.map(a => a.id)).toEqual(["c", "b"]);
    });
    test("sanitize drops malformed attempts and clamps values", () => {
        const clean = sanitizeAttempts([attempt("ok", 0), { id: "bad" }, null, { ...attempt("x", 0), finger: "toe" }, { ...attempt("big", 0), wpm: 9999 }]);
        expect(clean.map(a => a.id).sort()).toEqual(["big", "ok"]);
        expect(clean.find(a => a.id === "big")!.wpm).toBe(400);
    });
});

describe("review schedule", () => {
    test("a level is due one day after the first pass, then spaces out", () => {
        expect(dueLevels([attempt("a", 0)], T0 + 0.5 * DAY)).toEqual([]);
        const first = dueLevels([attempt("a", 0)], T0 + 1.5 * DAY);
        expect(first).toHaveLength(1);
        expect(first[0]).toMatchObject({ finger: "pointer", level: 1, checks: 0 });
        // Pass the 1-day check, now due 3 days later.
        const afterCheck = [attempt("a", 0), attempt("b", 1.5)];
        expect(dueLevels(afterCheck, T0 + 3 * DAY)).toEqual([]);
        expect(dueLevels(afterCheck, T0 + 5 * DAY)[0]).toMatchObject({ checks: 1 });
    });
    test("retaking several times in one evening is one check, and a failed check changes nothing", () => {
        const sameDay = [attempt("a", 0), attempt("b", 0.1), attempt("c", 0.2)];
        expect(dueLevels(sameDay, T0 + 1.5 * DAY)[0].checks).toBe(0);
        const failed = [attempt("a", 0), attempt("fail", 2, { accuracy: 80, stars: 3 })];
        expect(dueLevels(failed, T0 + 3 * DAY)[0].checks).toBe(0);
    });
    test("levels never passed are not scheduled", () => {
        expect(dueLevels([attempt("a", 0, { accuracy: 90 })], T0 + 30 * DAY)).toEqual([]);
        expect(dueLevels([attempt("a", 0, { finger: "custom", level: 0 })], T0 + 30 * DAY)).toEqual([]);
    });
});

describe("progress over time", () => {
    test("needs three drills, then compares early with recent averages", () => {
        expect(levelTrends([attempt("a", 0), attempt("b", 1)])).toEqual([]);
        const trend = levelTrends([attempt("a", 0, { wpm: 10 }), attempt("b", 1, { wpm: 14 }), attempt("c", 2, { wpm: 20 }), attempt("d", 3, { wpm: 24 })])[0];
        expect(trend).toMatchObject({ attempts: 4, early: { wpm: 12 }, recent: { wpm: 22 }, deltaWpm: 10 });
        expect(trend.series.map(p => p.wpm)).toEqual([10, 14, 20, 24]);
    });
    test("per-key trend reports faster, slower or steady with enough samples", () => {
        const list = [attempt("a", 0, { keys: keys(500) }), attempt("b", 1, { keys: keys(480) }), attempt("c", 2, { keys: keys(300) }), attempt("d", 3, { keys: keys(280) })];
        expect(keyTrends(list, "pointer", 1)[0]).toMatchObject({ key: "f", direction: "faster" });
        expect(keyTrends(list.slice(0, 2), "pointer", 1)).toEqual([]);
    });
    test("lesson week counts the last seven days only", () => {
        const week = lessonWeek([attempt("a", 0), attempt("b", 0.1), attempt("old", -20)], T0 + 1 * DAY);
        expect(week).toMatchObject({ drills: 2, practiceDays: 1, levelsPassed: 1 });
    });
});

describe("weak keys from lessons", () => {
    test("needs enough presses and ignores keys with a single slip", () => {
        resetAllLearnProgress();
        const progress = JSON.parse(JSON.stringify($learnProgress.get()));
        progress.pointer.levels[0].keyStats = { f: { attempts: 30, errors: 6, latencySamples: 28, totalLatencyMs: 28 * 400 }, j: { attempts: 30, errors: 0, latencySamples: 28, totalLatencyMs: 28 * 300 }, k: { attempts: 5, errors: 3, latencySamples: 4, totalLatencyMs: 4 * 900 }, a: { attempts: 40, errors: 1, latencySamples: 38, totalLatencyMs: 38 * 310 } };
        const weak = weakFromLessons(progress);
        expect(weak).toHaveLength(1);
        expect(weak[0]).toMatchObject({ finger: "pointer", level: 1 });
        expect(weak[0].keys.map(k => k.key)).toEqual(["f"]);
    });
});

describe("lesson sync merge", () => {
    const level = (stars: number, completed: boolean, attempts: number) => ({ bestWPM: stars * 2, bestAccuracy: 95, stars, completed, keyStats: { f: { attempts, errors: 0, latencySamples: attempts, totalLatencyMs: attempts * 300 } } });
    const finger = (first: ReturnType<typeof level>) => ({ bestWPM: first.bestWPM, bestAccuracy: 95, levels: [first, level(0, false, 0), level(0, false, 0)] });
    test("best-of per level, completion is a union, key stats are never summed", () => {
        const merged = mergeProgress({ pointer: finger(level(6, false, 40)) }, { pointer: finger(level(10, true, 25)), middle: finger(level(2, false, 5)) });
        expect(merged.pointer!.levels[0]).toMatchObject({ stars: 10, completed: true });
        expect(merged.pointer!.levels[0].keyStats!.f.attempts).toBe(40);
        expect(merged.middle).toBeDefined();
    });
    test("merging twice changes nothing and junk input is ignored", () => {
        const doc = cleanDoc({ progress: { pointer: finger(level(6, false, 40)) }, attempts: [attempt("a", 0)] });
        expect(mergeLearnDocs(doc, doc)).toEqual(doc);
        expect(cleanDoc("junk")).toEqual({ progress: {}, attempts: [] });
    });
});
