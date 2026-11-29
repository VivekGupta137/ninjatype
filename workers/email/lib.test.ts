import { describe, expect, test } from "bun:test";
import { isOwnSender, resendSchedule, statusFromEvent, tokenMatches, validateEmail } from "./lib";

const now = Date.UTC(2026, 0, 1);
const base = { from: "vivek@ninjatype.com", to: "a@b.co, c@d.io", subject: "Hi", body: "Hello" };

describe("email lib", () => {
    test("senders must be on the domain", () => {
        expect(isOwnSender("vivekgupta@ninjatype.com")).toBe(true);
        expect(isOwnSender("custom.name@ninjatype.com")).toBe(true);
        expect(isOwnSender("x@evil.com")).toBe(false);
        expect(isOwnSender("a@b@ninjatype.com")).toBe(false);
    });
    test("validates and dedupes recipients", () => {
        const r = validateEmail({ ...base, to: "a@b.co a@b.co" }, now);
        expect(r.ok && r.value.to).toEqual(["a@b.co"]);
        expect(validateEmail({ ...base, to: "nope" }, now).ok).toBe(false);
        expect(validateEmail({ ...base, subject: "a\nb" }, now).ok).toBe(false);
    });
    test("bcc is validated and counts toward the limit", () => {
        const r = validateEmail({ ...base, bcc: "x@y.zz" }, now);
        expect(r.ok && r.value.bcc).toEqual(["x@y.zz"]);
        expect(validateEmail({ ...base, bcc: "bad" }, now).ok).toBe(false);
        const many = Array.from({ length: 50 }, (_, i) => `u${i}@y.zz`).join(",");
        expect(validateEmail({ ...base, bcc: many }, now).ok).toBe(false);
    });
    test("past or imminent schedules send now", () => {
        const r = validateEmail({ ...base, scheduledAt: new Date(now + 1000).toISOString() }, now);
        expect(r.ok && r.value.scheduledAt).toBeNull();
        const f = validateEmail({ ...base, scheduledAt: new Date(now + 3600e3).toISOString() }, now);
        expect(f.ok && f.value.scheduledAt).toBe(now + 3600e3);
    });
    test("30 day window", () => {
        expect(validateEmail({ ...base, scheduledAt: now + 10 * 864e5 }, now).ok).toBe(true);
        expect(validateEmail({ ...base, scheduledAt: now + 40 * 864e5 }, now).ok).toBe(false);
        expect(resendSchedule(null, now)).toBeUndefined();
        expect(resendSchedule(now + 3600e3, now)).toBe(new Date(now + 3600e3).toISOString());
    });
    test("event mapping", () => {
        expect(statusFromEvent("delivered")).toBe("sent");
        expect(statusFromEvent("bounced")).toBe("failed");
        expect(statusFromEvent("scheduled")).toBe("scheduled");
    });
    test("token compare", () => {
        expect(tokenMatches("abc", "abc")).toBe(true);
        expect(tokenMatches("abd", "abc")).toBe(false);
        expect(tokenMatches("", "")).toBe(false);
    });
});
