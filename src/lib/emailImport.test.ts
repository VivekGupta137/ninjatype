import { describe, expect, test } from "bun:test";
import { parseEmailImport, toLocalInput } from "./emailImport";

const one = { bcc: ["z@z.co"], from: "vivek@ninjatype.com", to: ["a@b.co", "c@d.io"], subject: "Hi", body: "Yo" };

describe("parseEmailImport", () => {
    test("accepts an array or { emails }", () => {
        const a = parseEmailImport(JSON.stringify([one]));
        expect(a.ok && a.drafts[0].to).toBe("a@b.co, c@d.io");
        expect(a.ok && a.drafts[0].bcc).toBe("z@z.co");
        expect(parseEmailImport(JSON.stringify({ emails: [one] })).ok).toBe(true);
    });
    test("rejects bad input", () => {
        expect(parseEmailImport("{").ok).toBe(false);
        expect(parseEmailImport("[]").ok).toBe(false);
        expect(parseEmailImport(JSON.stringify([{ ...one, subject: "" }])).ok).toBe(false);
    });
    test("schedule becomes a local datetime input value", () => {
        expect(toLocalInput("nope")).toBe("");
        expect(toLocalInput("2026-12-01T10:30:00")).toBe("2026-12-01T10:30");
    });
});
