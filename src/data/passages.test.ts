import { describe, expect, test } from "bun:test";
import passagesEn from "./passages-en.json";
import { PASSAGE_SOURCES, passageSourceFor, hasPassages } from "@/constants/passages";
import { PASSAGE_TYPES } from "@/constants/wordTypes";

describe("book passages", () => {
    test("English set: 20–30 typeable public-domain passages with credits", () => {
        const items = passagesEn.quotes;
        expect(items.length).toBeGreaterThanOrEqual(20);
        expect(items.length).toBeLessThanOrEqual(30);
        expect(new Set(items.map(item => item.quote)).size).toBe(items.length);
        for (const item of items) {
            const words = item.quote.split(" ").length;
            expect(words).toBeGreaterThanOrEqual(40);
            expect(words).toBeLessThanOrEqual(150);
            // Typeable on a US keyboard: printable ASCII, single spaces, no line breaks.
            expect(item.quote).toMatch(/^[\x21-\x7e]+( [\x21-\x7e]+)*$/);
            expect(item.book && item.author).toBeTruthy();
            expect(item.year).toBeLessThan(1930);
            expect(item.source).toStartWith("https://www.gutenberg.org/ebooks/");
        }
    });
    test("every locale source has a label and unknown locales fall back to English", () => {
        for (const source of Object.values(PASSAGE_SOURCES)) expect(Object.hasOwn(PASSAGE_TYPES, source)).toBe(true);
        expect(passageSourceFor("en")).toBe("passages-en");
        expect(passageSourceFor("de")).toBe("passages-en");
        expect(hasPassages("de")).toBe(false);
    });
});
