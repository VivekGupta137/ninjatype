import { lazy, Suspense, useEffect, useRef, type ReactNode } from "react";
import { useStore } from "@nanostores/react";
import { ArrowRight, Check, LockKeyhole, MailCheck } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { $account, refreshAccount } from "@/store/account";
import { accessFor, type AccessState, type GateSurface } from "@/lib/entitlements";
import { rememberGate, takeGate, trackGate } from "@/lib/accountGateEvents";
import { verifiedCallback } from "@/lib/accountApi";
import "@/styles/ui.css";
import "@/styles/account-gate.css";

// The inbox/resend form (and Turnstile) only loads when an unverified user actually sees it.
const CheckInbox = lazy(() => import("./EmailFlows").then(m => ({ default: m.CheckInbox })));

export interface GateLabels {
    freeAccount?: string;
    signUp: string;
    signIn: string;
    verifyTitle: string;
    retry: string;
    error: string;
}

export interface RequireAccountProps {
    surface: GateSurface;
    /** Short uppercase eyebrow above the title. Defaults to "Free account" or the verify title. */
    eyebrow?: string;
    /** Friendly heading for the prompt card, e.g. "Race with friends". */
    title?: string;
    /** Polite explanation of why signing in helps. */
    reason: string;
    /** Optional short list of what unlocks with a free account. */
    highlights?: string[];
    /** Quiet reassurance line below the actions, e.g. "Free forever · takes a few seconds". */
    note?: string;
    /** Custom icon inside the keycap badge. Defaults to a lock (guest) or mail check (unverified). */
    icon?: ReactNode;
    /** Shown while the account loads and (inert) behind the prompt, so the page never looks empty. Defaults to `children` while loading. */
    preview?: ReactNode;
    /** Something guests can still do, e.g. Quick race or "Practise level 1". */
    alternative?: ReactNode;
    /** Turn the gate off (kill switch). */
    enabled?: boolean;
    /** When the account cannot be loaded: true lets the content through (client-only gates); false shows a retry. */
    failOpen?: boolean;
    /** Where to return after sign-in and email verification. Defaults to the current page including its query. */
    next?: string;
    /** Replace the prompt card with something smaller. Receives the access state. */
    renderPrompt?: (state: "out" | "unverified", defaultPrompt: ReactNode) => ReactNode;
    labels?: GateLabels;
    children: ReactNode;
}

const EN_LABELS: Required<GateLabels> = {
    freeAccount: "Free account",
    signUp: "Create a free account",
    signIn: "Sign in",
    verifyTitle: "Please verify your email",
    retry: "Try again",
    error: "We couldn't load your account right now. Please try again in a moment.",
};

export interface AccountPromptProps {
    state: "out" | "unverified";
    surface: GateSurface;
    eyebrow?: string;
    title?: string;
    reason: string;
    highlights?: string[];
    note?: string;
    icon?: ReactNode;
    alternative?: ReactNode;
    next: string;
    labels?: GateLabels;
    email?: string;
}

/** Prompt card for guests and unverified users. Exported so surfaces can place it inside their own layout (e.g. over a typing area). */
export function AccountPrompt({
    state,
    surface,
    eyebrow,
    title,
    reason,
    highlights,
    note,
    icon,
    alternative,
    next,
    labels = EN_LABELS,
    email,
}: AccountPromptProps) {
    const shown = useRef(false);
    useEffect(() => {
        if (!shown.current) {
            shown.current = true;
            trackGate("account_gate_shown", surface);
        }
    }, [surface]);
    const l = { ...EN_LABELS, ...labels };
    const leave = (signup: boolean) => () => {
        if (signup) trackGate("account_gate_signup", surface);
        rememberGate(surface);
    };
    const query = encodeURIComponent(next);
    const badgeIcon = icon ?? (state === "out" ? <LockKeyhole size={20} aria-hidden="true" /> : <MailCheck size={20} aria-hidden="true" />);
    const heading = state === "unverified" ? l.verifyTitle : title;
    const tag = eyebrow ?? (state === "out" ? l.freeAccount : l.verifyTitle);

    return (
        <section className="gate-prompt" aria-label={heading ?? (state === "out" ? l.signUp : l.verifyTitle)}>
            <div className="gate-head">
                <span className="gate-icon" aria-hidden="true">{badgeIcon}</span>
                <div className="gate-titles">
                    {tag && <span className="gate-eyebrow">{tag}</span>}
                    {heading && <h3 className="gate-title">{heading}</h3>}
                </div>
            </div>
            <p className={heading ? "gate-reason" : "gate-reason gate-reason--lead"}>{reason}</p>
            {state === "out" && highlights && highlights.length > 0 && (
                <ul className="gate-highlights">
                    {highlights.map((item) => (
                        <li key={item}>
                            <Check size={14} aria-hidden="true" />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            )}
            <div className="gate-footer">
                {state === "out" ? (
                    <div className="gate-actions">
                        <KeyLink variant="primary" isActive rel="nofollow" href={`/account/?mode=signup&next=${query}`} onClick={leave(true)}>
                            {l.signUp}
                            <ArrowRight size={15} aria-hidden="true" />
                        </KeyLink>
                        <KeyLink variant="secondary" rel="nofollow" href={`/account/?next=${query}`} onClick={leave(false)}>
                            {l.signIn}
                        </KeyLink>
                        {alternative}
                    </div>
                ) : (
                    <>
                        {email && (
                            <Suspense fallback={null}>
                                <CheckInbox email={email} sent={false} callbackURL={verifiedCallback(`/account/?next=${query}`)} />
                            </Suspense>
                        )}
                        {alternative && <div className="gate-alt">{alternative}</div>}
                    </>
                )}
                {state === "out" && note && <p className="gate-note">{note}</p>}
            </div>
        </section>
    );
}

export default function RequireAccount({
    surface,
    eyebrow,
    title,
    reason,
    highlights,
    note,
    icon,
    preview,
    alternative,
    enabled = true,
    failOpen = false,
    next,
    renderPrompt,
    labels = EN_LABELS,
    children,
}: RequireAccountProps) {
    const account = useStore($account);
    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    const state: AccessState = accessFor(account);
    const returned = useRef(false);
    useEffect(() => {
        if (state === "ok" && !returned.current) {
            returned.current = true;
            if (takeGate() === surface) trackGate("account_gate_return", surface);
        }
    }, [state, surface]);

    if (!enabled || state === "ok") return <>{children}</>;
    if (state === "loading") return <>{preview ?? children}</>;
    const l = { ...EN_LABELS, ...labels };
    if (state === "error") {
        if (failOpen) return <>{children}</>;
        return (
            <div className="gate">
                <section className="gate-prompt" role="alert">
                    <div className="gate-head">
                        <span className="gate-icon" aria-hidden="true"><LockKeyhole size={20} /></span>
                        <div className="gate-titles">
                            {title && <h3 className="gate-title">{title}</h3>}
                        </div>
                    </div>
                    <p className="gate-reason">{l.error}</p>
                    <div className="gate-footer">
                        <div className="gate-actions">
                            <KeyButton variant="primary" isActive onPress={() => { $account.set({ status: "loading" }); void refreshAccount(); }}>{l.retry}</KeyButton>
                            {alternative}
                        </div>
                    </div>
                </section>
            </div>
        );
    }
    const target = next ?? (typeof window === "undefined" ? "/" : `${window.location.pathname}${window.location.search}`);
    const prompt = (
        <AccountPrompt
            state={state}
            surface={surface}
            eyebrow={eyebrow}
            title={title}
            reason={reason}
            highlights={highlights}
            note={note}
            icon={icon}
            alternative={alternative}
            next={target}
            labels={l}
            email={account.status === "in" ? account.user.email : undefined}
        />
    );
    return (
        <div className={preview ? "gate gate--with-preview" : "gate"}>
            {renderPrompt ? renderPrompt(state, prompt) : prompt}
            {preview && <div className="gate-preview" aria-hidden="true" inert>{preview}</div>}
        </div>
    );
}
