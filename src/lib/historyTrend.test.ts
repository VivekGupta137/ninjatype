import { describe, expect, it } from "bun:test";
import { historyTrend } from "./historyTrend";
import type { TypingSession } from "@/store/history";

const s = (i: number, wpm: number, accuracy = 95, extra: Partial<TypingSession> = {}): TypingSession =>
    ({ timestamp: i * 1000, wpm, accuracy, cpm: wpm * 5, errors: 0, duration: 30, mode: "time", ...extra });

describe("historyTrend", () => {
    it("needs at least four scored attempts", () => {
        expect(historyTrend([s(1, 40), s(2, 50), s(3, 60)])).toBeNull();
    });
    it("compares the latest window with the one before it, oldest-first regardless of input order", () => {
        const list = [s(4, 60, 98), s(1, 40, 90), s(3, 60, 98), s(2, 40, 90)];
        expect(historyTrend(list)).toEqual({ window: 2, wpmDelta: 20, accuracyDelta: 8 });
    });
    it("caps the window and ignores failed strict attempts", () => {
        const list = [...Array.from({ length: 12 }, (_, i) => s(i, 50 + i)), s(99, 0, 0, { strictFailure: "error" })];
        expect(historyTrend(list)).toEqual({ window: 5, wpmDelta: 5, accuracyDelta: 0 });
    });
});
