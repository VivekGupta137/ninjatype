import { describe, expect, test } from "bun:test";
import { FINGER_LEVELS } from "@/constants/fingerLessons";
import { getAllFingers } from "@/constants/fingerKeys";
import { buildLevelWordDrill, wordScore } from "./wordDrill";
import pool from "@/data/words-5k.json";
import deWords from "@/data/words-de-1k.json";
import { FINGER_LEVELS_DE } from "@/constants/fingerLessonsDe";

const WORDS = pool.words;

describe("Words mode drills", () => {
    test("every finger level is covered by real words from the pool", () => {
        for (const finger of getAllFingers()) for (let level = 1; level <= 3; level++) {
            const keys = FINGER_LEVELS[finger][level - 1].keys;
            for (let run = 0; run < 5; run++) {
                const drill = buildLevelWordDrill(keys, WORDS, `${finger}${level}${run}`);
                expect(drill).not.toBeNull();
                const items = drill!.split(" ");
                expect(items.length).toBeGreaterThanOrEqual(9);
                expect(items.length).toBeLessThanOrEqual(14);
                for (const key of keys) expect(drill!.includes(key)).toBe(true);
                for (const item of items) for (const part of item.split("/")) expect(WORDS).toContain(part.replace(/[^a-z]/g, ""));
            }
        }
    });
    test("the same seed gives the same drill", () => {
        const keys = FINGER_LEVELS.pointer[0].keys;
        expect(buildLevelWordDrill(keys, WORDS, "seed")).toBe(buildLevelWordDrill(keys, WORDS, "seed"));
        expect(buildLevelWordDrill(keys, WORDS, "seed")).not.toBe(buildLevelWordDrill(keys, WORDS, "other"));
    });
    test("prefers words made of practised keys", () => {
        const keys = new Set(["a", "s", "d", "f"]);
        expect(wordScore("sad", keys)).toBe(1);
        expect(wordScore("sat", keys)).toBeCloseTo(2 / 3);
        const drill = buildLevelWordDrill(["a", "s", "d", "f"], WORDS, "x")!;
        const average = drill.split(" ").reduce((sum, word) => sum + wordScore(word, keys), 0) / drill.split(" ").length;
        expect(average).toBeGreaterThan(0.5);
    });
    test("returns null when the list has too few matches", () => {
        expect(buildLevelWordDrill(["f", "j"], ["fish", "just"], "x")).toBeNull();
        expect(buildLevelWordDrill([";"], WORDS, "x")).toBeNull();
        expect(buildLevelWordDrill(["q", "z"], ["cat", "dog", "hat", "map", "pen", "sun", "run", "cup"], "x")).toBeNull();
    });
    test("works for locale levels with accented letters", () => {
        const keys = FINGER_LEVELS_DE.pinky[2].keys;
        const drill = buildLevelWordDrill(keys, deWords.words, "de");
        expect(drill === null || keys.filter(k => /\p{L}/u.test(k)).every(k => drill.includes(k))).toBe(true);
    });
});
