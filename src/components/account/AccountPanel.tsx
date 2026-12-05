import { PasswordField, SelectField } from "@/components/ui/Fields";
import { CardHeading, LoadingRow } from "@/components/ui/Feedback";
import { Hint } from "@/components/ui/InfoTip";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip, Input, Label, Separator, TextField, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { ArrowRight, Check, LogOut, Shuffle } from "lucide-react";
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
import { EmailNotVerifiedError, MIN_PASSWORD, signIn, signOut, signUp, validateCredentials, verifiedCallback } from "@/lib/accountApi";
import { nextLabel, safeNext } from "@/lib/accountNext";
import { peekGate, trackGate } from "@/lib/accountGateEvents";
import "@/styles/ui.css";
import "@/styles/account.css";
import "@/styles/share.css";

/** Inline error alert (kit Notice). */
function ErrorAlert({ message }: { message: string }) {
    return <Notice tone="danger" title="Something went wrong" role="alert">{message}</Notice>;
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
        return <Notice tone="danger" role="alert" title={LINK_ERRORS[linkError] ?? "This link did not work."}>{what}</Notice>;
    }
    if (verified) return <Notice tone="success" title="Email confirmed">Your account is active.</Notice>;
    return null;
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
            <CardHeading>{view === "inbox" ? "Confirm your email" : "One more step"}</CardHeading>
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
                <CardHeading>{signUpMode ? "Create your free account" : "Welcome back"}</CardHeading>
                <p className="acct-note">{signUpMode ? (emailOn ? "Takes a few seconds. No card needed. We'll email you a link to confirm your address." : "Takes a few seconds. No card needed.") : "Sign in to sync your history and manage Pro."}</p>
            </div>
            {info && <Notice tone="success" title={info} />}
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
                <PasswordField isRequired value={password} onChange={setPassword} autoComplete={signUpMode ? "new-password" : "current-password"}
                    placeholder={`At least ${MIN_PASSWORD} characters`} description={signUpMode ? (emailOn ? `Use ${MIN_PASSWORD}+ characters.` : `Use ${MIN_PASSWORD}+ characters. There is no password reset yet, so keep it somewhere safe.`) : undefined} />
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

/** The first few Pro features plus a link to the full list, so the account cards stay short. */
function ProHighlights({ count = 5 }: { count?: number }) {
    return (
        <>
            <ul className="acct-checks">{PRO_INCLUDES.slice(0, count).map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
            {PRO_INCLUDES.length > count && <p className="acct-note"><TextLink href="/pro/">See all {PRO_INCLUDES.length} Pro features</TextLink></p>}
        </>
    );
}

function WhyAccount() {
    return (
        <aside className="acct-why" aria-labelledby="acct-why-title">
            <h2 id="acct-why-title">Why create an account?</h2>
            <ul className="acct-checks">
                <li><Check size={16} aria-hidden="true" />Back up your history, streaks and lesson progress</li>
                <li><Check size={16} aria-hidden="true" />Keep practice in step across your devices</li>
                <li><Check size={16} aria-hidden="true" />{FREE_HISTORY_DAYS / 7} weeks of history free, or all of it with Pro</li>
            </ul>
            <Separator />
            <p className="acct-note acct-why-lead">Pro adds:</p>
            <ProHighlights />
            <p className="acct-note">It's optional: typing tests, lessons and races stay free without an account. We only store your email, display name and synced practice history.</p>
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
                    <ProfileAvatar username={id} style={avatar.style} variant={avatar.variant} initial={(name.trim()[0] || email[0] || "?").toUpperCase()} size={64} />
                    <div className="acct-profile-text">
                        <div className="acct-head">
                            <CardHeading>{name}</CardHeading>
                            <Chip size="sm" variant="soft" color={advertiser ? "accent" : pro ? "success" : "default"}><Chip.Label>{advertiser ? "Advertiser" : pro ? "Pro" : "Free plan"}</Chip.Label></Chip>
                        </div>
                        <p className="acct-email">{email}</p>
                    </div>
                </div>
                <Separator />
                <div className="acct-avatar-controls">
                    <SelectField className="acct-avatar-select" label="Profile picture" value={avatar.style} onChange={key => { if (isShareAvatarStyle(key)) chooseAvatar({ ...avatar, style: key }); }}
                        options={SHARE_AVATAR_STYLES.map(key => ({ id: key, label: SHARE_AVATAR_LABELS[key], icon: <AvatarPreview username={id} style={key} variant={avatar.variant} eager={key === avatar.style} /> }))} />
                    <Hint text="Shuffle avatar"><KeyButton isIconOnly aria-label="Shuffle avatar" onPress={() => chooseAvatar({ ...avatar, variant: nextVariant(avatar.variant) })}><Shuffle size={16} aria-hidden="true" /></KeyButton></Hint>
                    <p className="acct-note acct-avatar-note">Saved in this browser. <TextLink variant="muted" size="sm" href="/avatar-credits.txt">Artwork credits</TextLink></p>
                </div>
                {next && <div className="acct-actions"><KeyLink href={next} variant="primary">Continue to {nextLabel(next)}<ArrowRight size={16} aria-hidden="true" /></KeyLink></div>}
            </Card>

            {error && <ErrorAlert message={error} />}
            {advertiser && <AdvertiserOrders key={id} />}

            <div className="acct-grid">
                <Card className="acct-card">
                    <div className="acct-head"><CardHeading>Your plan</CardHeading><Chip size="sm" variant="soft" color={pro ? "success" : "default"}><Chip.Label>{pro ? "Pro · active" : "Free"}</Chip.Label></Chip></div>
                    {pro
                        ? <><p className="acct-note">Pro is active on this account. Manage billing or see what's included.</p><div className="acct-actions"><KeyLink href="/pro/">Manage Pro<ArrowRight size={16} aria-hidden="true" /></KeyLink></div></>
                        : <>
                            <p className="acct-note">You're on the free plan. Pro adds:</p>
                            <ProHighlights count={4} />
                            <div className="acct-actions"><KeyLink href="/pro/" variant="primary">See Pro plans<ArrowRight size={16} aria-hidden="true" /></KeyLink></div>
                        </>}
                </Card>
                <Card className="acct-card">
                    <CardHeading>History sync</CardHeading>
                    <p className="acct-note">Keep results, streaks, key stats and lesson progress backed up and in step across your devices.</p>
                    <BackupNote pro={pro} />
                    <div className="acct-actions"><HistorySyncControl /></div>
                </Card>
            </div>

            <Card className="acct-card acct-signout">
                <CardHeading>Sign out</CardHeading>
                <p className="acct-note">Signs this browser out of your account. Practice stored in this browser stays here, and you can sign back in any time.</p>
                <div className="acct-actions"><KeyButton isPending={busy} isDisabled={busy} onPress={() => run(signOut)}><LogOut size={16} aria-hidden="true" />Sign out</KeyButton></div>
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

    if (account.status === "loading") return <Card className="acct-card"><LoadingRow>Loading your account…</LoadingRow></Card>;
    if (account.status === "error") return <ErrorAlert message={account.message} />;
    const notice = resetUsed
        ? <Notice tone="success" title="Password updated. Sign in with your new password." />
        : <LinkNotice verified={verified || confirmedHere} resetLink={resetLink && !linkToken} linkError={linkError} />;
    if (account.status === "out") return <div className="acct-stack">{notice}<div className="acct-grid acct-grid--auth"><AuthForm initialMode={mode} next={next} resetToken={resetToken} resetLink={resetLink} onConfirmed={() => setConfirmedHere(true)} /><WhyAccount /></div></div>;
    // A reset link opened while signed in still works; saving it signs out every session, including this one.
    const reset = resetToken ? <Card className="acct-card"><ResetPasswordForm token={resetToken} onRestart={() => window.location.assign("/account/")} onDone={() => { setResetUsed(true); void refreshAccount(); }} /></Card> : null;
    return <div className="acct-stack">{notice}{reset}<Signed id={account.user.id} name={account.user.name} email={account.user.email} pro={account.pro} advertiser={!!account.advertiser} next={next} /></div>;
}
