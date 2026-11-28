import { describe, expect, test } from "bun:test";
import { canStartKeys, canStartWords, parseCustomWords, sanitizeCustomLessons } from "./customLesson";
import { buildCustomSentence } from "@/store/learnKeyboard";

describe("custom lessons", () => {
    test("pasted words are cleaned, deduplicated and long tokens skipped", () => {
        const { words, dropped } = parseCustomWords("Café  café résumé\n" + "x".repeat(40) + " git git");
        expect(words).toEqual(["Cafe", "cafe", "resume", "git"]);
        expect(dropped).toBe(2);
        expect(canStartWords(words)).toBe(true);
        expect(canStartWords(["a", "b"])).toBe(false);
    });
    test("needs at least two valid keys", () => {
        expect(canStartKeys(["a"])).toBe(false);
        expect(canStartKeys(["a", "s"])).toBe(true);
        expect(canStartKeys(["a", "1"])).toBe(false);
    });
    test("saved lessons are validated on load", () => {
        const list = sanitizeCustomLessons([
            { id: "1", title: "ok", keys: ["a", "s", "!"], words: null, mode: "words", length: 20 },
            { id: "2", title: "bad", keys: ["a"], words: null, mode: "letters", length: 20 },
            { id: "3", title: "w", keys: [], words: ["one", "two", "three"], mode: "letters", length: 999 },
            "junk",
        ]);
        expect(list.map(l => l.id)).toEqual(["1", "3"]);
        expect(list[0].keys).toEqual(["a", "s"]);
        expect(list[1].length).toBe(20);
    });
    test("drill builders fill the requested length", () => {
        expect(buildCustomSentence({ title: "t", keys: [], words: ["one", "two", "three"], mode: "letters", length: 10 }, null, "s").split(" ")).toHaveLength(10);
        expect(buildCustomSentence({ title: "t", keys: ["a", "s", "d"], words: null, mode: "letters", length: 20 }, null, "s").split(" ")).toHaveLength(20);
        const text = buildCustomSentence({ title: "t", keys: ["f", "j"], words: null, mode: "words", length: 20 }, ["fish", "just", "jolly", "fun", "if", "off", "jar", "jog", "fog", "elf"], "s");
        expect(text.split(" ")).toHaveLength(20);
    });
});
