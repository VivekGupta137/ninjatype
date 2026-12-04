import { describe, expect, test } from "bun:test";
import { nextLabel, safeNext } from "./accountNext";

describe("safeNext", () => {
    test("allows same-site paths", () => {
        expect(safeNext("/pro/")).toBe("/pro/");
        expect(safeNext(" /history/?x=1 ")).toBe("/history/?x=1");
    });
    test("rejects anything that could leave the site or loop", () => {
        for (const bad of [null, undefined, "", "pro", "//evil.com", "https://evil.com", "/\\evil.com", "/a\nb", "/account/", "javascript:alert(1)"]) expect(safeNext(bad)).toBeNull();
    });
    test("names known pages", () => {
        expect(nextLabel("/pro/")).toBe("Pro");
        expect(nextLabel("/unknown/")).toBe("where you were");
    });
});

describe("gate return paths", () => {
    test("invite, material and lesson links survive with their query", () => {
        for (const path of ["/multiplayer-typing-race/?room=abc&epoch=x1", "/my-material/?start=m1&from=training", "/learn/fingers/pointer/?level=2"]) expect(safeNext(path)).toBe(path);
    });
    test("names them", () => {
        expect(nextLabel("/multiplayer-typing-race/?room=abc")).toBe("your race");
        expect(nextLabel("/learn/fingers/pointer/?level=2")).toBe("your lesson");
        expect(nextLabel("/my-material/?start=1")).toBe("your material");
    });
});
