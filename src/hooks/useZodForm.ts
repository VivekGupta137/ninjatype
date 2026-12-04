import { useCallback, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";
import { FormSubmitError, validateForm, type FieldErrors, type FormValues } from "@/lib/formValidation";

export type FormStatus = "idle" | "submitting" | "success" | "error";

interface Options<S extends z.ZodType<unknown, FormValues>> {
    schema: S;
    initialValues: z.input<S>;
    /** Receives parsed (trimmed) data. Throw `FormSubmitError` for server-side field errors. */
    onSubmit: (data: z.output<S>) => Promise<void> | void;
    /** Shown in the summary when `onSubmit` throws something other than FormSubmitError. */
    fallbackError?: string;
}

/**
 * Form state for kit forms, validated with a Zod schema.
 * Validation timing ("reward early, punish late"): a field is checked on blur; once it shows an error it
 * re-checks on every change so the message clears as soon as it's fixed; after a submit attempt every field
 * re-checks live. On a failed submit focus moves to the first invalid field.
 */
export function useZodForm<S extends z.ZodType<unknown, FormValues>>({ schema, initialValues, onSubmit, fallbackError = "Something went wrong. Please try again." }: Options<S>) {
    type Values = z.input<S>;
    type Name = keyof Values & string;
    const [values, setValues] = useState<Values>(initialValues);
    const [errors, setErrors] = useState<FieldErrors<Values>>({});
    const [touched, setTouched] = useState<Partial<Record<Name, boolean>>>({});
    const [submitted, setSubmitted] = useState(false);
    const [status, setStatus] = useState<FormStatus>("idle");
    const [formError, setFormError] = useState<string | null>(null);
    const formRef = useRef<HTMLFormElement>(null);

    const check = useCallback((next: Values, names: Name[]) => {
        const { errors: all } = validateForm(schema, next);
        setErrors(prev => {
            const out = { ...prev };
            for (const n of names) { if (all[n]) out[n] = all[n]; else delete out[n]; }
            return out;
        });
    }, [schema]);

    const setValue = useCallback(<N extends Name>(name: N, value: Values[N]) => {
        setValues(prev => {
            const next = { ...prev, [name]: value };
            // Live re-check once the field has an error or the form was submitted; keep dependants (confirm) in sync.
            const live = (Object.keys(next) as Name[]).filter(n => n === name ? (submitted || !!errors[n]) : (!!errors[n] || (submitted && touched[n])));
            if (live.length) check(next, live);
            return next;
        });
        if (status === "success" || status === "error") setStatus("idle");
    }, [check, errors, submitted, touched, status]);

    const blur = useCallback((name: Name) => {
        setTouched(t => ({ ...t, [name]: true }));
        if ((values[name] as unknown) !== (initialValues[name] as unknown) || touched[name] || submitted) check(values, [name]);
    }, [check, values, initialValues, touched, submitted]);

    /** Props for a kit field (`FormTextField`, `FormCheckbox`). */
    const field = <N extends Name>(name: N) => ({
        name,
        value: values[name],
        error: errors[name],
        onChange: (v: Values[N]) => setValue(name, v),
        onBlur: () => blur(name),
    });

    const focusFirstInvalid = (errs: FieldErrors<Values>) => {
        const first = Object.keys(errs)[0];
        if (!first) return;
        requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus());
    };

    const handleSubmit = async (e?: FormEvent) => {
        e?.preventDefault();
        if (status === "submitting") return;
        setSubmitted(true);
        setFormError(null);
        const res = validateForm(schema, values);
        setErrors(res.errors);
        if (!res.success) {
            setStatus("error");
            setFormError(res.formErrors[0] ?? null);
            focusFirstInvalid(res.errors);
            return;
        }
        setStatus("submitting");
        try {
            await onSubmit(res.data);
            setStatus("success");
        } catch (err) {
            setStatus("error");
            if (err instanceof FormSubmitError) {
                setErrors(err.fieldErrors as FieldErrors<Values>);
                setFormError(err.message);
                focusFirstInvalid(err.fieldErrors as FieldErrors<Values>);
            } else setFormError(fallbackError);
        }
    };

    const reset = (next: Values = initialValues) => {
        setValues(next); setErrors({}); setTouched({}); setSubmitted(false); setStatus("idle"); setFormError(null);
    };

    return { values, errors, status, formError, formRef, field, setValue, handleSubmit, reset, isSubmitting: status === "submitting" };
}
