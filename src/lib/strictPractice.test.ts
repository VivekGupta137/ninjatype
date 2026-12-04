import { expect, test } from "bun:test";
import { ACCURACY_SAMPLE, effectiveChallenge, evaluateStrictEdit, NO_CHALLENGE } from "./strictPractice";

const config = { stopOnError: "on", accuracyLock: "98", noBackspace: "on", customSeconds: "3600", customWords: "1000" };

test("saved challenge preferences do not apply on Free and accept only bounded integers on Pro", () => {
    expect(effectiveChallenge(config, false)).toEqual(NO_CHALLENGE);
    expect(effectiveChallenge(config, true)).toEqual({ stopOnError: true, accuracy: 98, noBackspace: true, seconds: 3600, words: 1000 });
    expect(effectiveChallenge({ ...config, accuracyLock: "101", customSeconds: "4", customWords: "5.5" }, true)).toMatchObject({ accuracy: 0, seconds: 0, words: 0 });
});

test("stop-on-error ends after the first wrong character in an edit", () => {
    expect(evaluateStrictEdit({ ...NO_CHALLENGE, stopOnError: true }, "", "abxz", "abcd", 0, 0)).toEqual({ blocked: false, attempted: 3, errors: 1, failure: "error" });
});

test("accuracy ignores the first keystrokes, then fails only below its threshold", () => {
    const rules = { ...NO_CHALLENGE, accuracy: 75 };
    const target = "a".repeat(40);
    expect(evaluateStrictEdit(rules, "", "x", target, 0, 0).failure).toBeNull();
    const early = evaluateStrictEdit(rules, "", "xxxx", target, 0, 0);
    expect(early).toMatchObject({ attempted: 4, errors: 4, failure: null });
    const typed = "a".repeat(ACCURACY_SAMPLE - 6);
    const ok = evaluateStrictEdit(rules, "", typed + "xxxx", target, 0, 0);
    expect(ok.failure).toBeNull();
    expect(evaluateStrictEdit(rules, "", typed + "xxxxxx", target, 0, 0)).toMatchObject({ attempted: ACCURACY_SAMPLE, errors: 6, failure: "accuracy" });
});

test("no-backspace blocks deletion and replacement while allowing logical RTL appends", () => {
    const rules = { ...NO_CHALLENGE, noBackspace: true };
    for (const next of ["س", "سس"]) expect(evaluateStrictEdit(rules, "سل", next, "سلام", 2, 0)).toMatchObject({ blocked: true, attempted: 2, errors: 0 });
    expect(evaluateStrictEdit(rules, "سل", "سلا", "سلام", 2, 0)).toMatchObject({ blocked: false, attempted: 3, errors: 0 });
});

test("canonically equivalent composed input does not trigger an erroneous failure", () => {
    expect(evaluateStrictEdit({ ...NO_CHALLENGE, stopOnError: true }, "", "e\u0301", "é", 0, 0)).toMatchObject({ attempted: 1, errors: 0, failure: null });
});
