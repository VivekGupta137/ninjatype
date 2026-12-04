import { z } from "zod";

/**
 * Zod helpers for kit forms (see `useZodForm` and `components/ui/Form.tsx`). Pure, no DOM.
 * Schemas are plain `z.object(...)`; cross-field rules use `.refine(..., { path: ["field"] })`.
 */

export type FormValues = Record<string, unknown>;
/** First message per field. */
export type FieldErrors<T extends FormValues = FormValues> = Partial<Record<keyof T & string, string>>;

export type FormValidation<T extends FormValues, Out> =
    | { success: true; data: Out; errors: FieldErrors<T>; formErrors: string[] }
    | { success: false; errors: FieldErrors<T>; formErrors: string[] };

/** Validates the whole form. Issues on a field keep only their first message; issues without a path become form errors. */
export function validateForm<S extends z.ZodType<unknown, FormValues>>(schema: S, values: z.input<S>): FormValidation<z.input<S>, z.output<S>> {
    const result = schema.safeParse(values);
    if (result.success) return { success: true, data: result.data, errors: {}, formErrors: [] };
    const errors: FieldErrors<z.input<S>> = {};
    const formErrors: string[] = [];
    for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") { if (!(key in errors)) (errors as Record<string, string>)[key] = issue.message; }
        else if (!formErrors.includes(issue.message)) formErrors.push(issue.message);
    }
    return { success: false, errors, formErrors };
}

/** Error for one field, validated against the whole form so cross-field rules (confirm password) still apply. */
export function validateField<S extends z.ZodType<unknown, FormValues>>(schema: S, values: z.input<S>, name: keyof z.input<S> & string): string | undefined {
    return validateForm(schema, values).errors[name];
}

/**
 * Thrown from a form's submit handler for server-side failures. Field errors land on their fields;
 * the message shows in the form's error summary.
 */
export class FormSubmitError extends Error {
    constructor(message: string, public readonly fieldErrors: Record<string, string> = {}) {
        super(message);
        this.name = "FormSubmitError";
    }
}

/** Messages for the shared rules; pass translated strings on locale pages. */
export interface RuleMessages {
    required: string;
    email: string;
    tooShort: (min: number) => string;
    tooLong: (max: number) => string;
    passwordLetterDigit: string;
    passwordsMatch: string;
    acceptTerms: string;
}

export const EN_RULE_MESSAGES: RuleMessages = {
    required: "This field is required.",
    email: "Enter an email address like you@example.com.",
    tooShort: min => `Use at least ${min} characters.`,
    tooLong: max => `Use ${max} characters or fewer.`,
    passwordLetterDigit: "Include at least one letter and one number.",
    passwordsMatch: "Passwords don't match.",
    acceptTerms: "Accept the terms to continue.",
};

/** Reusable field rules. Strings are trimmed (except passwords); empty input reports `required` rather than a format error. */
export function formRules(m: RuleMessages = EN_RULE_MESSAGES) {
    const text = (min: number, max: number) => z.string().trim().min(1, m.required).min(min, m.tooShort(min)).max(max, m.tooLong(max));
    return {
        text,
        email: z.string().trim().min(1, m.required).pipe(z.email(m.email)),
        password: (min = 10) => z.string().min(1, m.required).min(min, m.tooShort(min)).max(128, m.tooLong(128))
            .refine(v => /\p{L}/u.test(v) && /\d/.test(v), m.passwordLetterDigit),
        required: z.string().min(1, m.required),
        accepted: z.boolean().refine(v => v, m.acceptTerms),
        /** Spread into `.refine(...)` on an object with `password` and `confirm`. */
        passwordsMatch: [(v: { password: string; confirm: string }) => v.password === v.confirm, { path: ["confirm"], message: m.passwordsMatch }] as [(v: { password: string; confirm: string }) => boolean, { path: string[]; message: string }],
        messages: m,
    };
}
