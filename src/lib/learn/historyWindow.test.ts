import { describe, expect, test } from "bun:test";
import { visibleWindow } from "./historyWindow";
import { lessonRequiresAccount } from "./access";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1);
const at = (n: number) => n;

describe("visibleWindow", () => {
    test("Pro sees everything", () => {
        const items = [NOW - 400 * DAY, NOW];
        expect(visibleWindow(items, { tier: "pro", now: NOW, at })).toEqual({ visible: items, lockedCount: 0 });
    });
    test("guests see no past attempts", () => {
        expect(visibleWindow([NOW, NOW - DAY], { tier: "guest", now: NOW, at })).toEqual({ visible: [], lockedCount: 2 });
    });
    test("free accounts see the last 2 weeks, newest first", () => {
        const r = visibleWindow([NOW - 15 * DAY, NOW - 13 * DAY, NOW], { tier: "free", now: NOW, at });
        expect(r.visible).toEqual([NOW, NOW - 13 * DAY]);
        expect(r.lockedCount).toBe(1);
    });
    test("free accounts are not capped by count", () => {
        const items = Array.from({ length: 80 }, (_, i) => NOW - i * 1000);
        expect(visibleWindow(items, { tier: "free", now: NOW, at }).visible).toHaveLength(80);
    });
    test("does not mutate the input", () => {
        const items = [1, 3, 2].map(n => NOW - n);
        visibleWindow(items, { tier: "free", now: NOW, at });
        expect(items).toEqual([NOW - 1, NOW - 3, NOW - 2]);
    });
});

test("only level 1 is open to guests", () => {
    expect([1, 2, 3].map(lessonRequiresAccount)).toEqual([false, true, true]);
});
