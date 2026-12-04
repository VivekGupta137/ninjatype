import { expect, test } from "bun:test";
import { windowKeypressAnalytics } from "./keypressWindow";
import type { KeypressAnalyticsData } from "@/store/keypressAnalytics";

const DAY = 86_400_000;
const now = new Date(2026, 5, 15, 12).getTime();
const keys = { a: { expected: 1, errors: 0, presses: 1, totalLatencyMs: 100 } };
const attempt = (id: string, daysAgo: number) => ({ sessionId: id, timestamp: now - daysAgo * DAY, keys });
const data: KeypressAnalyticsData = {
    version: 1 as KeypressAnalyticsData["version"],
    recentAttempts: [attempt("new", 1), attempt("edge", 27), attempt("old", 40)],
    monthlyBuckets: { "2026-06": keys, "2026-05": keys, "2026-04": keys, "2026-03": keys },
};

test("pro sees everything", () => {
    expect(windowKeypressAnalytics(data, "pro", now)).toBe(data);
});

test("guest sees nothing", () => {
    const out = windowKeypressAnalytics(data, "guest", now);
    expect(out.recentAttempts).toEqual([]);
    expect(out.monthlyBuckets).toEqual({});
});

test("free keeps attempts from the last 28 days and months overlapping that window", () => {
    const out = windowKeypressAnalytics(data, "free", now);
    expect(out.recentAttempts.map(a => a.sessionId)).toEqual(["new", "edge"]);
    expect(Object.keys(out.monthlyBuckets).sort()).toEqual(["2026-05", "2026-06"]);
});

test("windowing does not mutate stored data", () => {
    windowKeypressAnalytics(data, "free", now);
    expect(data.recentAttempts).toHaveLength(3);
    expect(Object.keys(data.monthlyBuckets)).toHaveLength(4);
});
