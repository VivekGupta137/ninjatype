import { describe, expect, test } from "bun:test";
import { hasArabicScript } from "./arabicScript";

describe("hasArabicScript", () => {
    test("detects Arabic letters", () => {
        expect(hasArabicScript("سلام")).toBe(true);
        expect(hasArabicScript("لا")).toBe(true);
    });

    test("ignores Latin, digits and punctuation", () => {
        expect(hasArabicScript("hello")).toBe(false);
        expect(hasArabicScript("123 ,.;")).toBe(false);
        expect(hasArabicScript("")).toBe(false);
    });
});
