import { useId, useState, type ReactNode } from "react";
import { Checkbox, Description, FieldError, Form as HeroForm, Input, InputGroup, Label, Link, Spinner, TextArea, TextField } from "@heroui/react";
import { Eye, EyeOff } from "lucide-react";
import KeyButton from "./KeyButton";
import Notice from "./Notice";
import "@/styles/ui.css";

/**
 * Form kit: HeroUI Form/TextField/Checkbox wired to `useZodForm` (hooks/useZodForm.ts).
 * Fields take the props returned by `form.field(name)`; validation is Zod-driven and shown with
 * `validationBehavior="aria"` so the browser never shows native bubbles.
 */

type FieldBase<V> = {
    name: string;
    value: V;
    error?: string;
    onChange: (value: V) => void;
    onBlur?: () => void;
    label: ReactNode;
    /** Hint under the field. Stays visible while an error shows, so the rule isn't lost. */
    description?: ReactNode;
    isRequired?: boolean;
    isDisabled?: boolean;
    className?: string;
};

export type FormTextFieldProps = FieldBase<string> & {
    type?: "text" | "email" | "password" | "url" | "tel" | "search";
    placeholder?: string;
    autoComplete?: string;
    maxLength?: number;
    /** Multi-line input (HeroUI TextArea). */
    multiline?: boolean;
    rows?: number;
    /** Labels for the password reveal key (pass translations on locale pages). */
    revealLabels?: { show: string; hide: string };
};

/** Labelled text input with hint, inline error and (for passwords) a show/hide key. */
export function FormTextField({ name, value, error, onChange, onBlur, label, description, isRequired, isDisabled, className, type = "text", placeholder, autoComplete, maxLength, multiline, rows = 4, revealLabels = { show: "Show password", hide: "Hide password" } }: FormTextFieldProps) {
    const [reveal, setReveal] = useState(false);
    const isPassword = type === "password";
    return (
        <TextField name={name} value={value} onChange={onChange} onBlur={onBlur} type={isPassword && reveal ? "text" : type}
            isRequired={isRequired} isDisabled={isDisabled} isInvalid={!!error} validationBehavior="aria"
            className={["kf-field", className].filter(Boolean).join(" ")}>
            <Label>{label}</Label>
            {multiline ? <TextArea placeholder={placeholder} rows={rows} maxLength={maxLength} className="kf-input" />
                : isPassword ? (
                    <InputGroup className="kf-group">
                        <InputGroup.Input placeholder={placeholder} autoComplete={autoComplete} maxLength={maxLength} />
                        <InputGroup.Suffix>
                            <KeyButton variant="ghost" size="sm" isIconOnly isDisabled={isDisabled} className="kf-reveal"
                                aria-label={reveal ? revealLabels.hide : revealLabels.show} isActive={reveal} onPress={() => setReveal(r => !r)}>
                                {reveal ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                            </KeyButton>
                        </InputGroup.Suffix>
                    </InputGroup>
                ) : <Input placeholder={placeholder} autoComplete={autoComplete} maxLength={maxLength} className="kf-input" />}
            {description && <Description className="kf-hint">{description}</Description>}
            <FieldError className="kf-error">{error}</FieldError>
        </TextField>
    );
}

export type FormCheckboxProps = Omit<FieldBase<boolean>, "label"> & { children: ReactNode };

/** Checkbox (terms, opt-ins) with an inline error linked via aria-describedby. */
export function FormCheckbox({ name, value, error, onChange, onBlur, description, isRequired, isDisabled, className, children }: FormCheckboxProps) {
    const id = useId();
    const describedBy = [description && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
    return (
        <div className={["kf-field kf-check", className].filter(Boolean).join(" ")} data-invalid={error ? "true" : undefined}>
            <Checkbox name={name} isSelected={value} onChange={v => { onChange(v); onBlur?.(); }} isRequired={isRequired} isDisabled={isDisabled}
                isInvalid={!!error} validationBehavior="aria" aria-describedby={describedBy}>
                <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
                <Checkbox.Content><Label>{children}</Label></Checkbox.Content>
            </Checkbox>
            {description && <p id={`${id}-hint`} className="kf-hint">{description}</p>}
            {error && <p id={`${id}-error`} className="kf-error">{error}</p>}
        </div>
    );
}

export type FormErrorSummaryProps = {
    /** Field errors from `useZodForm`. Empty → nothing renders (unless `message`). */
    errors: Partial<Record<string, string>>;
    /** Field labels, keyed like `errors`, used as link text. */
    labels: Record<string, string>;
    /** Form-level message (server error, cross-field rule). */
    message?: string | null;
    title?: ReactNode;
    /** Only show after a submit attempt so the summary doesn't nag while typing. */
    isVisible?: boolean;
};

/** Danger Notice listing every problem; each item focuses its field. Pair with inline FieldErrors. */
export function FormErrorSummary({ errors, labels, message, title, isVisible = true }: FormErrorSummaryProps) {
    const entries = Object.entries(errors).filter((e): e is [string, string] => !!e[1]);
    if (!isVisible || (!entries.length && !message)) return null;
    const focus = (name: string) => document.querySelector<HTMLElement>(`form [name="${CSS.escape(name)}"]`)?.focus();
    const heading = title ?? (entries.length ? (entries.length === 1 ? "Fix 1 problem to continue" : `Fix ${entries.length} problems to continue`) : "Something went wrong");
    return (
        <Notice tone="danger" role="alert" title={heading} className="kf-summary">
            {message && <p className="kf-summary__msg">{message}</p>}
            {entries.length > 0 && (
                <ul className="kf-summary__list">
                    {entries.map(([name, msg]) => (
                        <li key={name}>
                            <Link className="text-link text-link--underline" onPress={() => focus(name)}>{labels[name] ?? name}</Link>: {msg}
                        </li>
                    ))}
                </ul>
            )}
        </Notice>
    );
}

export type FormSubmitProps = {
    children: ReactNode;
    isPending?: boolean;
    /** Label while pending (also announced). */
    pendingLabel?: ReactNode;
    isDisabled?: boolean;
    className?: string;
};

/** Full-width primary submit key; shows a spinner and blocks repeat submits while pending. */
export function FormSubmit({ children, isPending, pendingLabel = "Please wait…", isDisabled, className }: FormSubmitProps) {
    return (
        <KeyButton type="submit" variant="primary" isPending={isPending} isDisabled={isDisabled} className={["kf-submit", className].filter(Boolean).join(" ")}>
            {isPending ? <><Spinner size="sm" color="current" aria-hidden="true" /><span>{pendingLabel}</span></> : children}
        </KeyButton>
    );
}

export type KitFormProps = {
    children: ReactNode;
    onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
    formRef?: React.Ref<HTMLFormElement>;
    className?: string;
    "aria-label"?: string;
    "aria-busy"?: boolean;
};

/** HeroUI Form with the kit layout (`kf-form`); `validationBehavior="aria"` turns off native browser bubbles. */
export function KitForm({ children, onSubmit, formRef, className, ...aria }: KitFormProps) {
    return (
        <HeroForm ref={formRef} validationBehavior="aria" onSubmit={onSubmit} className={["kf-form", className].filter(Boolean).join(" ")} {...aria}>
            {children}
        </HeroForm>
    );
}
