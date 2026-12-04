import { useState } from "react";
import { Card, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { z } from "zod";
import { FormCheckbox, FormErrorSummary, FormSubmit, FormTextField, KitForm } from "./Form";
import Notice from "./Notice";
import KeyButton from "./KeyButton";
import { FormSubmitError, formRules } from "@/lib/formValidation";
import { useZodForm } from "@/hooks/useZodForm";
import "@/styles/account.css";

const r = formRules();

const signUpSchema = z.object({
    name: r.text(2, 40),
    email: r.email,
    password: r.password(10),
    confirm: r.required,
    terms: r.accepted,
}).refine(...r.passwordsMatch);

const signInSchema = z.object({ email: r.email, password: r.required });

const SIGN_UP_LABELS = { name: "Display name", email: "Email", password: "Password", confirm: "Confirm password", terms: "Terms" };
const SIGN_IN_LABELS = { email: "Email", password: "Password" };

const wait = (ms: number) => new Promise(res => setTimeout(res, ms));

/** Simulated server: taken@example.com is "already registered", fail@example.com is a network failure. */
async function fakeServer(email: string) {
    await wait(900);
    if (email.toLowerCase() === "taken@example.com") throw new FormSubmitError("We couldn't create your account.", { email: "An account with this email already exists. Sign in instead." });
    if (email.toLowerCase() === "fail@example.com") throw new Error("network");
}

function SignUpForm() {
    const form = useZodForm({
        schema: signUpSchema,
        initialValues: { name: "", email: "", password: "", confirm: "", terms: false },
        onSubmit: data => fakeServer(data.email),
        fallbackError: "We couldn't reach the server. Check your connection and try again.",
    });
    if (form.status === "success") return (
        <div className="kf-form">
            <Notice tone="success" role="status" title="Check your inbox">We sent a confirmation link to {form.values.email.trim()}. (Demo: nothing was sent.)</Notice>
            <KeyButton onPress={() => form.reset()}>Start over</KeyButton>
        </div>
    );
    return (
        <KitForm formRef={form.formRef} onSubmit={form.handleSubmit} aria-label="Create account" aria-busy={form.isSubmitting}>
            <FormErrorSummary errors={form.errors} labels={SIGN_UP_LABELS} message={form.formError} isVisible={form.status === "error"} />
            <FormTextField {...form.field("name")} label="Display name" placeholder="Your name" autoComplete="nickname" maxLength={40} isRequired />
            <FormTextField {...form.field("email")} label="Email" type="email" placeholder="you@example.com" autoComplete="email" isRequired
                description="Try taken@example.com (server field error) or fail@example.com (network error)." />
            <FormTextField {...form.field("password")} label="Password" type="password" placeholder="At least 10 characters" autoComplete="new-password" isRequired
                description="10+ characters with at least one letter and one number." />
            <FormTextField {...form.field("confirm")} label="Confirm password" type="password" autoComplete="new-password" isRequired />
            <FormCheckbox {...form.field("terms")} isRequired>I agree to the terms and privacy policy</FormCheckbox>
            <FormSubmit isPending={form.isSubmitting} pendingLabel="Creating account…">Create account</FormSubmit>
        </KitForm>
    );
}

function SignInForm() {
    const form = useZodForm({
        schema: signInSchema,
        initialValues: { email: "", password: "" },
        onSubmit: async () => { await wait(700); throw new FormSubmitError("Email or password is incorrect."); },
    });
    return (
        <KitForm formRef={form.formRef} onSubmit={form.handleSubmit} aria-label="Sign in" aria-busy={form.isSubmitting}>
            <FormErrorSummary errors={form.errors} labels={SIGN_IN_LABELS} message={form.formError} isVisible={form.status === "error"} />
            <FormTextField {...form.field("email")} label="Email" type="email" placeholder="you@example.com" autoComplete="email" isRequired />
            <FormTextField {...form.field("password")} label="Password" type="password" autoComplete="current-password" isRequired />
            <FormSubmit isPending={form.isSubmitting} pendingLabel="Signing in…">Sign in</FormSubmit>
        </KitForm>
    );
}

/** Auth card as on /account/: mode switch + Zod-validated forms with inline errors, error summary and server errors. */
export function FormCardDemo() {
    const [mode, setMode] = useState<"signIn" | "signUp">("signUp");
    const signUp = mode === "signUp";
    return (
        <Card className="acct-card cmp-form-card">
            <ToggleButtonGroup className="key-group acct-switch" selectionMode="single" disallowEmptySelection aria-label="Sign in or create an account"
                selectedKeys={new Set([mode])} onSelectionChange={keys => { const key = [...keys][0] as "signIn" | "signUp" | undefined; if (key) setMode(key); }}>
                <ToggleButton id="signIn" className="key-btn key-btn--ghost">Sign in</ToggleButton>
                <ToggleButton id="signUp" className="key-btn key-btn--ghost">Create account</ToggleButton>
            </ToggleButtonGroup>
            <div>
                <h2>{signUp ? "Create your free account" : "Welcome back"}</h2>
                <p className="acct-note">{signUp ? "Takes a few seconds. No card needed." : "Any password shows the server-error state."}</p>
            </div>
            {signUp ? <SignUpForm key="up" /> : <SignInForm key="in" />}
        </Card>
    );
}

const noop = () => {};

/** Static field states for the showcase. */
export function FieldStatesDemo() {
    const [bio, setBio] = useState("");
    return (
        <div className="kf-form">
            <FormTextField name="s-default" value="" onChange={noop} label="Default" placeholder="Placeholder shows an example" />
            <FormTextField name="s-hint" value="ninja" onChange={noop} label="With hint" description="3–20 letters, numbers or dashes." isRequired />
            <FormTextField name="s-error" value="ninja@" onChange={noop} label="Invalid" type="email" error="Enter an email address like you@example.com." isRequired />
            <FormTextField name="s-disabled" value="Locked value" onChange={noop} label="Disabled" isDisabled />
            <FormTextField name="s-bio" value={bio} onChange={setBio} label="Multiline" multiline rows={3} maxLength={160} description={`${bio.length} / 160`} />
            <FormCheckbox name="s-check" value={false} onChange={noop} error="Accept the terms to continue.">Checkbox with error</FormCheckbox>
        </div>
    );
}
