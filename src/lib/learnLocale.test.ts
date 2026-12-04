import { describe, expect, test } from "bun:test";
import "@/lib/appStringsServer";
import {
    LEARN_LOCALES,
    dictionaryFor,
    fingerHrefFor,
    fingerKeysFor,
    ghostHrefFor,
    keyboardRowsFor,
    learnHrefFor,
    practiceHrefFor,
    raceHrefFor,
    tr,
} from "./learnLocale";
import { ARABIC_101_LETTER_ROWS } from "@/constants/arabic101Layout";
import { FINGER_KEYS_AR } from "@/constants/fingerKeysAr";
import { dictionaryKeysFor } from "@/constants/wordTypes";
import wordsAr1k from "@/data/words-ar-1k.json";

describe("Arabic locale registry", () => {
    test("ar is a registered learn locale", () => {
        expect(LEARN_LOCALES).toContain("ar");
    });

    test("routes point at the Arabic keyword pages", () => {
        expect(practiceHrefFor("ar")).toBe("/ar/typing-test/");
        expect(learnHrefFor("ar")).toBe("/ar/learn-typing/");
        expect(fingerHrefFor("ar", "pinky")).toBe("/ar/learn-typing/pinky/");
        expect(raceHrefFor("ar")).toBe("/ar/multiplayer-typing-race/");
        expect(ghostHrefFor("ar")).toBe("/ar/typing-race/");
    });

    test("uses the Arabic 101 layout and finger keys", () => {
        expect(keyboardRowsFor("ar")).toBe(ARABIC_101_LETTER_ROWS);
        expect(fingerKeysFor("ar")).toBe(FINGER_KEYS_AR);
    });

    test("dictionary follows the locale and is the only Arabic list offered", () => {
        expect(dictionaryFor("ar")).toBe("ar-1k");
        expect(dictionaryKeysFor("ar")).toEqual(["ar-1k"]);
    });

    test("tr returns the Arabic chrome string for shipped keys and English otherwise", () => {
        expect(tr("ar", "Learn touch typing.", "Tastschreiben lernen.")).toBe("تعلّم الكتابة باللمس.");
        expect(tr("ar", "not-a-translated-key", "x")).toBe("not-a-translated-key");
        expect(tr("en", "Hello", "Hallo")).toBe("Hello");
    });
});

describe("Arabic word list", () => {
    test("holds 1000 unique harakat-free Arabic words", () => {
        const words = wordsAr1k.words;
        expect(words.length).toBe(1000);
        expect(new Set(words).size).toBe(1000);
        for (const word of words) {
            expect(word).toMatch(/^[\u0621-\u064A]+$/);
        }
    });
});
