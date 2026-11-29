import { describe, expect, test } from "bun:test";
import type { RosterEntry } from "./types";
import { UNGROUPED, filterRoster, lastPracticeLabel, rosterGroups, rosterStatus, sortRoster, trendLabel, usagePercent, yearlySavingsPercent } from "./rosterView";

const NOW = new Date(2026, 5, 15, 15, 0, 0).getTime();
const H = 3_600_000, D = 24 * H;
const row = (o: Partial<RosterEntry>): RosterEntry => ({
    linkId: "l", studentUserId: "u", displayName: "Ann", nickname: null, groupLabel: null, status: "active", shareEnabled: true,
    requestedAt: 0, acceptedAt: 0, lastSessionAt: NOW - H, sessions7d: 0, sessionsTotal: 0, avgWpm: null, bestWpm: null, avgAccuracy: null, trendPct: null, unreadFromStudent: 0, ...o,
});

describe("rosterStatus", () => {
    test("link state beats everything", () => {
        expect(rosterStatus(row({ status: "pending" }), NOW).label).toBe("Pending");
        expect(rosterStatus(row({ status: "paused", shareEnabled: false }), NOW).label).toBe("Paused");
    });
    test("sharing and recency", () => {
        expect(rosterStatus(row({ shareEnabled: false }), NOW).label).toBe("Not sharing");
        expect(rosterStatus(row({ lastSessionAt: null }), NOW).label).toBe("Waiting");
        expect(rosterStatus(row({ lastSessionAt: NOW - 2 * H }), NOW).label).toBe("Active today");
        expect(rosterStatus(row({ lastSessionAt: NOW - 3 * D }), NOW).label).toBe("Active this week");
        expect(rosterStatus(row({ lastSessionAt: NOW - 8 * D }), NOW).label).toBe("Inactive 7d+");
    });
});

describe("trendLabel", () => {
    test("arrows carry words", () => {
        expect(trendLabel(12.4)).toEqual({ arrow: "▲", text: "Up 12%", tone: "success" });
        expect(trendLabel(-5)).toEqual({ arrow: "▼", text: "Down 5%", tone: "danger" });
        expect(trendLabel(0.2).text).toBe("Steady");
        expect(trendLabel(null).text).toBe("Not enough data");
    });
});

describe("lastPracticeLabel", () => {
    test("relative text", () => {
        expect(lastPracticeLabel(null, NOW)).toBe("Never");
        expect(lastPracticeLabel(NOW - H, NOW)).toBe("Today");
        expect(lastPracticeLabel(NOW - D, NOW)).toBe("Yesterday");
        expect(lastPracticeLabel(NOW - 4 * D, NOW)).toBe("4 days ago");
    });
});

describe("sortRoster", () => {
    const rows = [row({ linkId: "a", displayName: "bob", avgWpm: 40 }), row({ linkId: "b", displayName: "Alice", avgWpm: null }), row({ linkId: "c", displayName: "Cy", avgWpm: 60 })];
    test("names ascending, case-insensitive", () => expect(sortRoster(rows, "name", "asc").map(r => r.linkId)).toEqual(["b", "a", "c"]));
    test("numbers descending; nulls last in both directions", () => {
        expect(sortRoster(rows, "avgWpm", "desc").map(r => r.linkId)).toEqual(["c", "a", "b"]);
        expect(sortRoster(rows, "avgWpm", "asc").map(r => r.linkId)).toEqual(["a", "c", "b"]);
    });
    test("does not mutate", () => { const copy = [...rows]; sortRoster(rows, "name", "desc"); expect(rows).toEqual(copy); });
});

describe("filterRoster", () => {
    const rows = [row({ linkId: "a", groupLabel: "Period 1" }), row({ linkId: "b", groupLabel: "Period 2", nickname: "Zed" }), row({ linkId: "c" })];
    test("groups", () => {
        expect(rosterGroups(rows)).toEqual(["Period 1", "Period 2"]);
        expect(filterRoster(rows, { group: "Period 2", query: "" }).map(r => r.linkId)).toEqual(["b"]);
        expect(filterRoster(rows, { group: UNGROUPED, query: "" }).map(r => r.linkId)).toEqual(["c"]);
        expect(filterRoster(rows, { group: null, query: "" })).toHaveLength(3);
    });
    test("search matches nickname", () => expect(filterRoster(rows, { group: null, query: " zed " }).map(r => r.linkId)).toEqual(["b"]));
});

describe("numbers", () => {
    test("usagePercent", () => { expect(usagePercent(2, 3)).toBe(67); expect(usagePercent(5, 3)).toBe(100); expect(usagePercent(0, 0)).toBe(100); });
    test("yearlySavingsPercent", () => expect(yearlySavingsPercent(5.99, 50)).toBe(30));
});
