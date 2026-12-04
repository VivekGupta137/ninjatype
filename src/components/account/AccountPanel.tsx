import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useStore } from "@nanostores/react";
import { Alert, Card, Chip, Dropdown, Input, Label, TextField, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { ArrowRight, Check, ChevronDown, Eye, EyeOff, LogOut, Shuffle, Trash2 } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { $account, refreshAccount } from "@/store/account";
import { $history } from "@/store/history";
import { FREE_HISTORY_DAYS } from "@/lib/learn/historyWindow";
import HistorySyncControl from "./HistorySyncControl";
import AdvertiserOrders from "./AdvertiserOrders";
import { PRO_INCLUDES } from "./proContent";
import ProfileAvatar from "./ProfileAvatar";
import AvatarPreview from "@/components/share/AvatarPreview";
import TextLink from "@/components/ui/TextLink";
import { loadProfileAvatar, nextVariant, saveProfileAvatar, DEFAULT_PROFILE_AVATAR, type ProfileAvatar as AvatarChoice } from "@/lib/profileAvatar";
import { SHARE_AVATAR_LABELS, SHARE_AVATAR_STYLES, isShareAvatarStyle } from "@/lib/shareAvatar";
import { useAuthConfig, useCaptcha } from "./SignupCaptcha";
import { CheckInbox, ForgotPassword, ResetPasswordForm } from "./EmailFlows";
import { deleteAccount, EmailNotVerifiedError, MIN_PASSWORD, signIn, signOut, signUp, validateCredentials, verifiedCallback } from "@/lib/accountApi";
import { nextLabel, safeNext } from "@/lib/accountNext";
import { peekGate, trackGate } from "@/lib/accountGateEvents";
import "@/styles/ui.css";
import "@/styles/account.css";
import "@/styles/share.css";

/** Inline error alert, same structure as the "Inline alerts" example on /components/. */
function ErrorAlert({ message }: { message: string }) {
    return (
        <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content><Alert.Title>Something went wrong</Alert.Title><Alert.Description>{message}</Alert.Description></Alert.Content>
        </Alert>
    );
}

type Mode = "signIn" | "signUp";

interface Params { next: string | null; mode: Mode; resetToken: string | null; verified: boolean; linkError: string | null; resetLink: boolean }

/**
 * Query params: `?next=/pro/` (where to go after signing in), `?mode=signup`, and the email-link returns:
 * `?verified=1[&error=…]` (confirmation link) and `?mode=reset&token=…|error=…` (password reset link).
 * Read after mount so server and client markup match; one-time tokens are removed from the address bar immediately.
 */
function useParams() {
    const [params, setParams] = useState<Params>({ next: null, mode: "signIn", resetToken: null, verified: false, linkError: null, resetLink: false });
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const resetLink = q.get("mode") === "reset";
        const verified = q.get("verified") === "1";
        setParams({ next: safeNext(q.get("next")), mode: q.get("mode") === "signup" ? "signUp" : "signIn", resetToken: resetLink ? q.get("token") : null, verified, linkError: q.get("error"), resetLink });
        if (verified) { const gate = peekGate(); if (gate) trackGate("account_gate_verified", gate); }
        if (resetLink || verified) {
            for (const k of ["mode", "token", "verified", "error"]) q.delete(k);
            const rest = q.toString();
            history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
        }
    }, []);
    return params;
}

const LINK_ERRORS: Record<string, string> = {
    TOKEN_EXPIRED: "This link has expired.",
    INVALID_TOKEN: "This link is invalid or was already used.",
    USER_NOT_FOUND: "This account no longer exists.",
};

/** Result banner after following a confirmation or reset link. */
function LinkNotice({ verified, resetLink, linkError }: Pick<Params, "verified" | "resetLink" | "linkError">) {
    if (!verified && !resetLink) return null;
    if (linkError) {
        const what = resetLink ? "Request a new reset link from “Forgot password?”." : "Sign in to send a new confirmation link.";
        return <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Title>{LINK_ERRORS[linkError] ?? "This link did not work."}</Alert.Title><Alert.Description>{what}</Alert.Description></Alert.Content></Alert>;
    }
    if (verified) return <Alert status="success" role="status"><Alert.Indicator /><Alert.Content><Alert.Title>Email confirmed</Alert.Title><Alert.Description>Your account is active.</Alert.Description></Alert.Content></Alert>;
    return null;
}

function PasswordField({ label, value, onChange, autoComplete, placeholder, hint }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string; hint?: string }) {
    const [show, setShow] = useState(false);
    return (
        <TextField name="password" type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={onChange} isRequired>
            <Label>{label}</Label>
            <div className="acct-pw">
                <Input placeholder={placeholder} />
                <button type="button" className="acct-pw-toggle" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
            </div>
            {hint && <p className="acct-hint">{hint}</p>}
        </TextField>
    );
}

type View = Mode | "forgot" | "reset" | "inbox" | "unverified";

function AuthForm({ initialMode, next, resetToken, resetLink, onConfirmed }: { initialMode: Mode; next: string | null; resetToken: string | null; resetLink: boolean; onConfirmed: () => void }) {
    /** The password from the last attempt, kept only in memory so the inbox screen can sign in once the link is opened elsewhere. */
    const pending = useRef("");
    const [view, setView] = useState<View>(resetToken ? "reset" : resetLink ? "forgot" : initialMode);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const config = useAuthConfig();
    const emailOn = !!config?.emailVerification;
    const mode: Mode = view === "signUp" ? "signUp" : "signIn";
    const captcha = useCaptcha("signup", view === "signUp");
    useEffect(() => setView(resetToken ? "reset" : resetLink ? "forgot" : initialMode), [initialMode, resetToken, resetLink]);
    const go = (v: View) => { setView(v); setError(null); setInfo(null); pending.current = ""; };
    const confirmed = async () => {
        pending.current = "";
        if (next) { window.location.assign(next); return; }
        onConfirmed();
        await refreshAccount();
    };
    // The confirmation link returns here (or to `next`); Better Auth signs the user in when it is opened.
    const callbackURL = verifiedCallback(next ? `/account/?next=${encodeURIComponent(next)}` : "/account/");

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        const problem = validateCredentials({ email, password, name }, mode);
        if (problem) return setError(problem);
        setBusy(true);
        setError(null);
        setInfo(null);
        try {
            if (mode === "signUp") {
                const { verify } = await signUp(email, password, name, captcha.token, callbackURL);
                pending.current = password;
                setPassword("");
                if (verify) { setView("inbox"); return; }
            } else {
                await signIn(email, password);
                setPassword("");
            }
            if (next) { window.location.assign(next); return; }
            await refreshAccount();
        } catch (e) {
            if (e instanceof EmailNotVerifiedError) { pending.current = password; setPassword(""); setView("unverified"); return; }
            setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
        } finally {
            if (mode === "signUp") captcha.consumed(); // tokens are single-use
            setBusy(false);
        }
    };

    if (view === "reset" && resetToken) return <Card className="acct-card"><ResetPasswordForm token={resetToken} onRestart={() => go("forgot")} onDone={() => { go("signIn"); setInfo("Password updated. Sign in with your new password."); }} /></Card>;
    if (view === "forgot") return <Card className="acct-card"><ForgotPassword initialEmail={email} onBack={() => go("signIn")} /></Card>;
    if (view === "inbox" || view === "unverified") return (
        <Card className="acct-card">
            <h2>{view === "inbox" ? "Confirm your email" : "One more step"}</h2>
            <CheckInbox email={email.trim()} callbackURL={callbackURL} sent={view === "inbox"} password={pending.current || undefined} onVerified={() => void confirmed()} />
            <div className="acct-actions"><KeyButton size="sm" variant="ghost" onPress={() => go("signIn")}>Back to sign in</KeyButton></div>
        </Card>
    );

    const signUpMode = mode === "signUp";
    return (
        <Card className="acct-card">
            <ToggleButtonGroup className="key-group acct-switch" selectionMode="single" disallowEmptySelection aria-label="Sign in or create an account"
                selectedKeys={new Set([mode])} onSelectionChange={keys => { const key = [...keys][0] as Mode | undefined; if (key) go(key); }}>
                <ToggleButton id="signIn" className="key-btn key-btn--ghost">Sign in</ToggleButton>
                <ToggleButton id="signUp" className="key-btn key-btn--ghost">Create account</ToggleButton>
            </ToggleButtonGroup>
            <div>
                <h2>{signUpMode ? "Create your free account" : "Welcome back"}</h2>
                <p className="acct-note">{signUpMode ? (emailOn ? "Takes a few seconds. No card needed. We'll email you a link to confirm your address." : "Takes a few seconds. No card needed.") : "Sign in to sync your history and manage Pro."}</p>
            </div>
            {info && <Alert status="success" role="status"><Alert.Indicator /><Alert.Content><Alert.Title>{info}</Alert.Title></Alert.Content></Alert>}
            <form className="acct-form" onSubmit={submit} noValidate>
                {signUpMode && (
                    <TextField name="name" autoComplete="nickname" value={name} onChange={setName} isRequired>
                        <Label>Display name</Label>
                        <Input placeholder="Your name" maxLength={40} />
                    </TextField>
                )}
                <TextField name="email" type="email" autoComplete="email" value={email} onChange={setEmail} isRequired>
                    <Label>Email</Label>
                    <Input placeholder="you@example.com" />
                </TextField>
                <PasswordField label="Password" value={password} onChange={setPassword} autoComplete={signUpMode ? "new-password" : "current-password"}
                    placeholder={`At least ${MIN_PASSWORD} characters`} hint={signUpMode ? (emailOn ? `Use ${MIN_PASSWORD}+ characters.` : `Use ${MIN_PASSWORD}+ characters. There is no password reset yet, so keep it somewhere safe.`) : undefined} />
                {signUpMode && captcha.widget}
                {error && <ErrorAlert message={error} />}
                <KeyButton type="submit" variant="primary" className="acct-submit" isDisabled={busy || !captcha.ready}>
                    {busy ? "Please wait…" : signUpMode ? "Create account" : "Sign in"}
                </KeyButton>
            </form>
            {!signUpMode && emailOn && <div className="acct-actions"><KeyButton size="sm" variant="ghost" onPress={() => go("forgot")}>Forgot password?</KeyButton></div>}
            {signUpMode && <p className="acct-note">By creating an account you agree to the <TextLink variant="underline" size="sm" href="/terms-of-service/">Terms of Service</TextLink> and <TextLink variant="underline" size="sm" href="/privacy-policy/">Privacy Policy</TextLink>.</p>}
            {next && <p className="acct-note">You'll go back to {nextLabel(next)} afterwards.</p>}
        </Card>
    );
}

function WhyAccount() {
    return (
        <aside className="acct-why" aria-label="About accounts">
            <h2>Why create an account?</h2>
            <p className="acct-note">It's optional. Typing tests, lessons and races stay free without one.</p>
            <ul className="acct-checks">
                {PRO_INCLUDES.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}
            </ul>
            <p className="acct-note">An account lets you subscribe to Pro. We only store your email, display name and synced practice history.</p>
        </aside>
    );
}

/** Read after mount: history lives in localStorage, so the server render has no count. */
function BackupNote({ pro }: { pro: boolean }) {
    const [count, setCount] = useState<number | null>(null);
    useEffect(() => { setCount($history.get().sessions.length); }, []);
    return (
        <p className="acct-note">
            Backed up: {count === null ? "your" : count} practice {count === 1 ? "session" : "sessions"} and your learn progress.{" "}
            {pro ? "Pro unlocks your full history." : `Free accounts show the last ${FREE_HISTORY_DAYS / 7} weeks; Pro unlocks your full history.`}
        </p>
    );
}

function Signed({ id, name, email, pro, advertiser, next }: { id: string; name: string; email: string; pro: boolean; advertiser: boolean; next: string | null }) {
    const [confirming, setConfirming] = useState(false);
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [avatar, setAvatar] = useState<AvatarChoice>(DEFAULT_PROFILE_AVATAR);
    useEffect(() => setAvatar(loadProfileAvatar(id)), [id]);
    const chooseAvatar = (next: AvatarChoice) => { setAvatar(next); saveProfileAvatar(id, next); };

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try { await action(); await refreshAccount(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Try again."); } finally { setBusy(false); }
    };

    return (
        <div className="acct-stack">
            <Card className="acct-card">
                <div className="acct-profile">
                    <ProfileAvatar username={id} style={avatar.style} variant={avatar.variant} initial={(name.trim()[0] || email[0] || "?").toUpperCase()} size={72} />
                    <div className="acct-profile-text">
                        <div className="acct-head">
                            <h2>{name}</h2>
                            <Chip size="sm" variant="soft" color={advertiser ? "accent" : pro ? "success" : "default"}><Chip.Label>{advertiser ? "Advertiser" : pro ? "Pro" : "Free plan"}</Chip.Label></Chip>
                        </div>
                        <p className="acct-email">{email}</p>
                    </div>
                    <KeyButton size="sm" isDisabled={busy} onPress={() => run(signOut)}><LogOut size={14} aria-hidden="true" />Sign out</KeyButton>
                </div>
                <div className="acct-avatar-controls">
                    <span className="acct-avatar-label" id="acct-avatar-label">Profile picture</span>
                    <Dropdown>
                        <KeyButton size="sm" aria-label={`Avatar style: ${SHARE_AVATAR_LABELS[avatar.style]}`}><AvatarPreview username={id} style={avatar.style} variant={avatar.variant} /><span>{SHARE_AVATAR_LABELS[avatar.style]}</span><ChevronDown size={14} aria-hidden="true" /></KeyButton>
                        <Dropdown.Popover className="share-avatar-popover" placement="bottom start">
                            <Dropdown.Menu aria-labelledby="acct-avatar-label" selectionMode="single" selectedKeys={new Set([avatar.style])} onAction={key => { if (isShareAvatarStyle(key)) chooseAvatar({ ...avatar, style: key }); }}>
                                {SHARE_AVATAR_STYLES.map(key => <Dropdown.Item key={key} id={key} textValue={SHARE_AVATAR_LABELS[key]}><AvatarPreview username={id} style={key} variant={avatar.variant} /><Label>{SHARE_AVATAR_LABELS[key]}</Label><Dropdown.ItemIndicator /></Dropdown.Item>)}
                            </Dropdown.Menu>
                        </Dropdown.Popover>
                    </Dropdown>
                    <KeyButton size="sm" isIconOnly aria-label="Shuffle avatar" onPress={() => chooseAvatar({ ...avatar, variant: nextVariant(avatar.variant) })}><Shuffle size={14} aria-hidden="true" /></KeyButton>
                    <span className="acct-note">Saved in this browser. <TextLink variant="muted" size="sm" href="/avatar-credits.txt">Artwork credits</TextLink></span>
                </div>
                {next && <div className="acct-actions"><KeyLink href={next} variant="primary">Continue to {nextLabel(next)}<ArrowRight size={16} aria-hidden="true" /></KeyLink></div>}
            </Card>

            {error && <ErrorAlert message={error} />}
            {advertiser && <AdvertiserOrders key={id} />}

            <div className="acct-grid">
                <Card className="acct-card">
                    <h2>Your plan</h2>
                    {pro
                        ? <><p className="acct-note">Pro is active on this account. Manage billing or see what's included.</p><div className="acct-actions"><KeyLink href="/pro/">Manage Pro</KeyLink></div></>
                        : <>
                            <p className="acct-note">You're on the free plan. Pro adds:</p>
                            <ul className="acct-checks">{PRO_INCLUDES.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                            <div className="acct-actions"><KeyLink href="/pro/" variant="primary">See Pro plans</KeyLink></div>
                        </>}
                </Card>
                <Card className="acct-card">
                    <h2>History sync</h2>
                    <p className="acct-note">Keep results, streaks, key stats and lesson progress backed up and in step across your devices.</p>
                    <BackupNote pro={pro} />
                    <div className="acct-actions"><HistorySyncControl /></div>
                </Card>
            </div>

            <Card className="acct-card acct-zone">
                <h2>Delete account</h2>
                <p className="acct-note">Permanently deletes your account and synced data. Practice stored in this browser is not affected.</p>
                {!confirming
                    ? <div className="acct-actions"><KeyButton variant="danger" size="sm" onPress={() => setConfirming(true)}><Trash2 size={14} aria-hidden="true" />Delete account</KeyButton></div>
                    : (
                        <form className="acct-form" onSubmit={e => { e.preventDefault(); void run(() => deleteAccount(password)); }}>
                            <TextField name="confirm-password" type="password" autoComplete="current-password" value={password} onChange={setPassword} isRequired>
                                <Label>Enter your password to confirm</Label>
                                <Input />
                            </TextField>
                            <div className="acct-actions">
                                <KeyButton type="submit" variant="danger" isDisabled={busy || !password}>Delete my account</KeyButton>
                                <KeyButton variant="ghost" onPress={() => { setConfirming(false); setPassword(""); }}>Cancel</KeyButton>
                            </div>
                        </form>
                    )}
            </Card>
        </div>
    );
}

export default function AccountPanel() {
    const account = useStore($account);
    const { next, mode, resetToken: linkToken, resetLink, verified, linkError } = useParams();
    const [resetUsed, setResetUsed] = useState(false);
    /** Set when the inbox screen noticed the address was confirmed on another device. */
    const [confirmedHere, setConfirmedHere] = useState(false);
    const resetToken = resetUsed ? null : linkToken;
    useEffect(() => { void refreshAccount(); }, []);

    if (account.status === "loading") return <p className="acct-note" aria-live="polite">Loading your account…</p>;
    if (account.status === "error") return <ErrorAlert message={account.message} />;
    const notice = resetUsed
        ? <Alert status="success" role="status"><Alert.Indicator /><Alert.Content><Alert.Title>Password updated. Sign in with your new password.</Alert.Title></Alert.Content></Alert>
        : <LinkNotice verified={verified || confirmedHere} resetLink={resetLink && !linkToken} linkError={linkError} />;
    if (account.status === "out") return <div className="acct-stack">{notice}<div className="acct-grid acct-grid--auth"><AuthForm initialMode={mode} next={next} resetToken={resetToken} resetLink={resetLink} onConfirmed={() => setConfirmedHere(true)} /><WhyAccount /></div></div>;
    // A reset link opened while signed in still works; saving it signs out every session, including this one.
    const reset = resetToken ? <Card className="acct-card"><ResetPasswordForm token={resetToken} onRestart={() => window.location.assign("/account/")} onDone={() => { setResetUsed(true); void refreshAccount(); }} /></Card> : null;
    return <div className="acct-stack">{notice}{reset}<Signed id={account.user.id} name={account.user.name} email={account.user.email} pro={account.pro} advertiser={!!account.advertiser} next={next} /></div>;
}
