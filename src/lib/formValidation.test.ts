import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { EN_RULE_MESSAGES, FormSubmitError, formRules, validateField, validateForm } from "./formValidation";

const r = formRules();
const signUp = z.object({ name: r.text(2, 40), email: r.email, password: r.password(10), confirm: r.required, terms: r.accepted })
    .refine(...r.passwordsMatch);
const good = { name: "  Ada ", email: " ada@example.com ", password: "typing12345", confirm: "typing12345", terms: true };

describe("validateForm", () => {
    test("valid input returns trimmed data and no errors", () => {
        const res = validateForm(signUp, good);
        expect(res.success).toBe(true);
        if (res.success) { expect(res.data.name).toBe("Ada"); expect(res.data.email).toBe("ada@example.com"); }
        expect(res.errors).toEqual({});
    });
    test("empty fields report required, not a format error", () => {
        const res = validateForm(signUp, { name: "", email: "", password: "", confirm: "", terms: false });
        expect(res.success).toBe(false);
        expect(res.errors.name).toBe(EN_RULE_MESSAGES.required);
        expect(res.errors.email).toBe(EN_RULE_MESSAGES.required);
        expect(res.errors.password).toBe(EN_RULE_MESSAGES.required);
        expect(res.errors.terms).toBe(EN_RULE_MESSAGES.acceptTerms);
    });
    test("keeps the first message per field", () => {
        expect(validateForm(signUp, { ...good, password: "short" }).errors.password).toBe(EN_RULE_MESSAGES.tooShort(10));
        expect(validateForm(signUp, { ...good, password: "onlyletterslong", confirm: "onlyletterslong" }).errors.password).toBe(EN_RULE_MESSAGES.passwordLetterDigit);
        expect(validateForm(signUp, { ...good, email: "ada@" }).errors.email).toBe(EN_RULE_MESSAGES.email);
    });
    test("cross-field rule lands on its path", () => {
        expect(validateField(signUp, { ...good, confirm: "typing99999" }, "confirm")).toBe(EN_RULE_MESSAGES.passwordsMatch);
        expect(validateField(signUp, good, "confirm")).toBeUndefined();
    });
    test("path-less issues become form errors", () => {
        const s = z.object({ a: z.string(), b: z.string() }).refine(v => v.a || v.b, "Fill in a or b.");
        const res = validateForm(s, { a: "", b: "" });
        expect(res.formErrors).toEqual(["Fill in a or b."]);
        expect(res.errors).toEqual({});
    });
    test("localized messages", () => {
        const de = formRules({ ...EN_RULE_MESSAGES, required: "Pflichtfeld." });
        expect(validateForm(z.object({ email: de.email }), { email: "" }).errors.email).toBe("Pflichtfeld.");
    });
});

test("FormSubmitError carries field errors", () => {
    const e = new FormSubmitError("Could not create the account.", { email: "Already registered." });
    expect(e).toBeInstanceOf(Error);
    expect(e.fieldErrors.email).toBe("Already registered.");
});
