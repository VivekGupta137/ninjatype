import { describe, expect, test } from "bun:test";
import { romajiToKana, segmentRomaji } from "./romajiKana";

describe("romajiToKana", () => {
    test("basic words", () => {
        expect(romajiToKana("watashi")).toBe("わたし");
        expect(romajiToKana("arigatou")).toBe("ありがとう");
        expect(romajiToKana("ooi")).toBe("おおい");
        expect(romajiToKana("shigoto")).toBe("しごと");
        expect(romajiToKana("tsukuru")).toBe("つくる");
    });
    test("ん, っ, ゃ and ー", () => {
        expect(romajiToKana("jikan")).toBe("じかん");
        expect(romajiToKana("konnichiha")).toBe("こんにちは");
        expect(romajiToKana("kitte")).toBe("きって");
        expect(romajiToKana("gakkou")).toBe("がっこう");
        expect(romajiToKana("kyou")).toBe("きょう");
        expect(romajiToKana("te-buru")).toBe("てーぶる");
        expect(romajiToKana("konpyu-ta-")).toBe("こんぴゅーたー");
    });
    test("segments cover the whole string", () => {
        const s = segmentRomaji("shigoto");
        expect(s.map((x) => x.romaji).join("")).toBe("shigoto");
        expect(s[0]).toMatchObject({ kana: "し", start: 0, end: 3 });
    });
});
