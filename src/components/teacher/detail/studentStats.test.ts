import { expect, test } from "bun:test";
import { newestFirst, relativeTime, studentOverviewStats } from "./studentStats";
import { lifetimeStatsFor } from "@/hooks/useHistory";
import type { TypingSession } from "@/lib/teacher/types";

const s = (timestamp: number, wpm: number, accuracy = 95, duration = 30): TypingSession => ({ timestamp, wpm, cpm: wpm * 5, accuracy, errors: 1, duration, mode: "time" });

test("overview stats match the history calculations", () => {
    const now = new Date(2026, 0, 10, 12);
    const sessions = [s(new Date(2026, 0, 10, 9).getTime(), 60, 96, 60), s(new Date(2026, 0, 9, 9).getTime(), 40, 90, 90)];
    const stats = studentOverviewStats(sessions, now);
    expect(stats).toMatchObject({ attempts: 2, avgWpm: 50, avgAccuracy: 93, bestWpm: 60, timePracticed: "2m", currentStreak: 2 });
});

test("lifetime stats from injected sessions use best and today's best", () => {
    const now = Date.now();
    expect(lifetimeStatsFor([s(now, 55), s(now - 3 * 864e5, 80)])).toEqual({ bestWpm: 80, todaysBest: 55 });
    expect(lifetimeStatsFor([])).toEqual({ bestWpm: 0, todaysBest: 0 });
});

test("newestFirst does not mutate and sorts descending", () => {
    const input = [s(1, 1), s(3, 3), s(2, 2)];
    expect(newestFirst(input).map(x => x.timestamp)).toEqual([3, 2, 1]);
    expect(input.map(x => x.timestamp)).toEqual([1, 3, 2]);
});

test("relativeTime", () => {
    expect(relativeTime(null)).toBe("No practice yet");
    expect(relativeTime(1000, 1000 + 2 * 3600e3)).toBe("2 h ago");
    expect(relativeTime(0 + 1, 1 + 86400e3)).toBe("1 day ago");
});
