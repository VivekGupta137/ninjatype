import { useEffect, useState, type SyntheticEvent } from "react";
import { Alert, Input, Label, TextField } from "@heroui/react";
import KeyButton from "@/components/ui/KeyButton";
import { MAX_PASSWORD, MIN_PASSWORD, requestPasswordReset, resendVerification, resetPassword, verifiedCallback } from "@/lib/accountApi";
import { useCaptcha } from "./SignupCaptcha";
import "@/styles/ui.css";
import "@/styles/account.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN = 60;
const message = (e: unknown) => e instanceof Error ? e.message : "Something went wrong. Try again.";

function Notice({ status, title, children }: { status: "success" | "danger" | "accent"; title: string; children?: React.ReactNode }) {
    return (
        <Alert status={status} role={status === "danger" ? "alert" : "status"}>
            <Alert.Indicator />
            <Alert.Content><Alert.Title>{title}</Alert.Title>{children && <Alert.Description>{children}</Alert.Description>}</Alert.Content>
        </Alert>
    );
}

/** Seconds left before another resend is allowed (counts down from `RESEND_COOLDOWN` after each send). */
function useCooldown(): [number, () => void] {
    const [left, setLeft] = useState(0);
    useEffect(() => {
        if (left <= 0) return;
        const t = setTimeout(() => setLeft(n => n - 1), 1000);
        return () => clearTimeout(t);
    }, [left]);
    return [left, () => setLeft(RESEND_COOLDOWN)];
}

/**
 * "Check your inbox" after sign-up, or after signing in with an unconfirmed address.
 * Resending needs a fresh Turnstile check, so the widget only appears when the user asks to resend.
 */
export function CheckInbox({ email, callbackURL = verifiedCallback(), sent = true }: { email: string; callbackURL?: string; sent?: boolean }) {
    const [open, setOpen] = useState(!sent);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [cooldown, startCooldown] = useCooldown();
    const captcha = useCaptcha("verify", open);
    useEffect(() => { if (sent) startCooldown(); }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

    const resend = async () => {
        setBusy(true); setError(null); setDone(false);
        try { await resendVerification(email, captcha.token, callbackURL); setDone(true); setOpen(false); startCooldown(); }
        catch (e) { setError(message(e)); }
        finally { captcha.consumed(); setBusy(false); }
    };

    return (
        <div className="acct-form" aria-live="polite">
            {sent
                ? <Notice status="accent" title="Check your inbox">We sent a confirmation link to <b>{email}</b>. Open it to activate your account. It expires in 24 hours.</Notice>
                : <Notice status="accent" title="Confirm your email first">Your account for <b>{email}</b> is not confirmed yet. Send a new confirmation link below.</Notice>}
            {done && <Notice status="success" title="Link sent">If {email} is waiting for confirmation, a new link is on its way.</Notice>}
            {error && <Notice status="danger" title="Could not send the link">{error}</Notice>}
            {open && captcha.widget}
            <div className="acct-actions">
                {open
                    ? <KeyButton size="sm" variant="primary" isDisabled={busy || !captcha.ready} onPress={() => void resend()}>{busy ? "Sending…" : "Send confirmation link"}</KeyButton>
                    : <KeyButton size="sm" isDisabled={cooldown > 0} onPress={() => setOpen(true)}>{cooldown > 0 ? `Resend link in ${cooldown}s` : "Resend link"}</KeyButton>}
            </div>
            <p className="acct-note">Not there? Check spam or promotions, and make sure the address is spelled right.</p>
        </div>
    );
}

/** "Forgot password?": asks for the email behind a Turnstile check and always shows the same confirmation. */
export function ForgotPassword({ initialEmail = "", onBack }: { initialEmail?: string; onBack: () => void }) {
    const [email, setEmail] = useState(initialEmail);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [cooldown, startCooldown] = useCooldown();
    const captcha = useCaptcha("reset");

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        if (!EMAIL.test(email.trim())) return setError("Enter a valid email address.");
        setBusy(true); setError(null);
        try { await requestPasswordReset(email, captcha.token); setSentTo(email.trim()); startCooldown(); }
        catch (e) { setError(message(e)); }
        finally { captcha.consumed(); setBusy(false); }
    };

    return (
        <div className="acct-form">
            <div>
                <h2>Reset your password</h2>
                <p className="acct-note">Enter the email you signed up with. We'll send a link to choose a new password.</p>
            </div>
            {sentTo && <Notice status="success" title="Check your inbox">If an account exists for <b>{sentTo}</b>, a reset link is on its way. It works once and expires in 1 hour.</Notice>}
            <form className="acct-form" onSubmit={submit} noValidate>
                <TextField name="email" type="email" autoComplete="email" value={email} onChange={setEmail} isRequired>
                    <Label>Email</Label>
                    <Input placeholder="you@example.com" />
                </TextField>
                {captcha.widget}
                {error && <Notice status="danger" title="Could not send the link">{error}</Notice>}
                <KeyButton type="submit" variant="primary" className="acct-submit" isDisabled={busy || !captcha.ready || cooldown > 0}>
                    {busy ? "Please wait…" : cooldown > 0 ? `Send again in ${cooldown}s` : sentTo ? "Send another link" : "Send reset link"}
                </KeyButton>
            </form>
            <div className="acct-actions"><KeyButton size="sm" variant="ghost" onPress={onBack}>Back to sign in</KeyButton></div>
        </div>
    );
}

/** Opened from the reset email (`/account/?mode=reset&token=…`): choose a new password. */
export function ResetPasswordForm({ token, onDone, onRestart }: { token: string; onDone: () => void; onRestart: () => void }) {
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
        if (password.length > MAX_PASSWORD) return setError(`Use at most ${MAX_PASSWORD} characters for your password.`);
        if (password !== confirm) return setError("The two passwords do not match.");
        setBusy(true); setError(null);
        try { await resetPassword(password, token); setPassword(""); setConfirm(""); onDone(); }
        catch (e) { setError(message(e)); }
        finally { setBusy(false); }
    };

    return (
        <div className="acct-form">
            <div>
                <h2>Choose a new password</h2>
                <p className="acct-note">Use {MIN_PASSWORD}+ characters. Saving signs you out on every other device.</p>
            </div>
            <form className="acct-form" onSubmit={submit} noValidate>
                <TextField name="new-password" type="password" autoComplete="new-password" value={password} onChange={setPassword} isRequired>
                    <Label>New password</Label>
                    <Input placeholder={`At least ${MIN_PASSWORD} characters`} />
                </TextField>
                <TextField name="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} isRequired>
                    <Label>Repeat new password</Label>
                    <Input />
                </TextField>
                {error && <Notice status="danger" title="Could not reset the password">{error}</Notice>}
                <KeyButton type="submit" variant="primary" className="acct-submit" isDisabled={busy || !password || !confirm}>{busy ? "Saving…" : "Save new password"}</KeyButton>
            </form>
            <div className="acct-actions"><KeyButton size="sm" variant="ghost" onPress={onRestart}>Request a new link</KeyButton></div>
        </div>
    );
}
