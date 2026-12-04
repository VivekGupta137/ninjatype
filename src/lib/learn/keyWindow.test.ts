import { describe, expect, test } from "bun:test";
import { windowedKeyMetrics } from "./keyWindow";
import { historyTierFor } from "./historyWindow";
import type { LearnAttempt } from "./attempts";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1);
const m = (attempts: number, errors = 0) => ({ attempts, errors, latencySamples: 0, totalLatencyMs: 0 });
const drill = (id: string, ageDays: number, keys: LearnAttempt["keys"], level = 1, finger: LearnAttempt["finger"] = "pointer"): LearnAttempt =>
    ({ id, finger, level, mode: "letters", wpm: 20, accuracy: 90, stars: 1, at: NOW - ageDays * DAY, keys });

const attempts = [drill("a", 1, { f: m(5, 1) }), drill("b", 40, { f: m(10, 2) }), drill("c", 2, { f: m(3) }, 2), drill("d", 3, { j: m(4) }, 1, "middle")];
const saved = { f: m(15, 3) };

describe("windowedKeyMetrics", () => {
    test("Pro keeps the saved totals untouched", () => {
        expect(windowedKeyMetrics({ saved, attempts, finger: "pointer", level: 1, tier: "pro", now: NOW })).toEqual({ metrics: saved, lockedCount: 0, legacyHidden: false });
    });
    test("free accounts count only drills from the last 2 weeks of this level", () => {
        const r = windowedKeyMetrics({ saved, attempts, finger: "pointer", level: 1, tier: "free", now: NOW });
        expect(r.metrics).toEqual({ f: m(5, 1) });
        expect(r.lockedCount).toBe(1);
        expect(r.legacyHidden).toBe(false);
    });
    test("guests see no past key results", () => {
        const r = windowedKeyMetrics({ saved, attempts, finger: "pointer", level: 1, tier: "guest", now: NOW });
        expect(r.metrics).toEqual({});
        expect(r.lockedCount).toBe(2);
    });
    test("totals with no dated drills are flagged as hidden legacy data", () => {
        const r = windowedKeyMetrics({ saved: { f: m(20) }, attempts, finger: "pointer", level: 1, tier: "free", now: NOW });
        expect(r.legacyHidden).toBe(true);
        expect(r.metrics).toEqual({ f: m(5, 1) });
    });
    test("nothing saved means nothing locked", () => {
        expect(windowedKeyMetrics({ saved: {}, attempts: [], finger: "ring", level: 2, tier: "free", now: NOW })).toEqual({ metrics: {}, lockedCount: 0, legacyHidden: false });
    });
});

describe("historyTierFor", () => {
    test("maps account states to tiers", () => {
        expect(historyTierFor({ status: "loading" })).toBe("pro");
        expect(historyTierFor({ status: "error" })).toBe("pro");
        expect(historyTierFor({ status: "out" })).toBe("guest");
        expect(historyTierFor({ status: "in", pro: false })).toBe("free");
        expect(historyTierFor({ status: "in", pro: true })).toBe("pro");
        expect(historyTierFor({ status: "out" }, true)).toBe("pro");
    });
});
