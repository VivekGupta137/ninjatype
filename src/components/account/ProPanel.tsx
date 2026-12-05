import { useCallback, useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip, Spinner } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { CalendarCheck, Check, CircleCheck, Clock, Crown, Gift, Sparkles } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import { checkoutUrl, confirmSubscription, portalUrl } from "@/lib/accountApi";
import { $account, refreshAccount } from "@/store/account";
import { checkoutFeature, trackPro } from "@/lib/proEvents";
import { PRO_INCLUDES, PRO_PRICE, PRO_TRIAL_DAYS, PRO_YEARLY_SAVING } from "./proContent";
import "@/styles/ui.css";
import "@/styles/pro.css";

const MONTHLY = PRO_PRICE.monthly;
const YEARLY = PRO_PRICE.yearly;
const SAVE = PRO_YEARLY_SAVING;
const TRIAL = PRO_TRIAL_DAYS;
const DAY = 86_400_000;
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
const daysLeft = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / DAY));

type Phase = "idle" | "confirming" | "failed";

/** Plans, checkout, post-payment confirmation and billing management for /pro/. */
export default function ProPanel() {
    const account = useStore($account);
    const [busy, setBusy] = useState<"monthly" | "yearly" | "portal" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [phase, setPhase] = useState<Phase>("idle");

    // Back from Dodo checkout: pull the subscription straight from Dodo (a few tries) so Pro doesn't hinge on webhook timing.
    const confirm = useCallback(async (subscriptionId: string) => {
        setPhase("confirming");
        for (let attempt = 0; attempt < 5; attempt++) {
            await confirmSubscription(subscriptionId);
            await refreshAccount();
            const now = $account.get();
            if (now.status === "in" && now.pro) { setPhase("idle"); history.replaceState(null, "", window.location.pathname); return; }
            await new Promise(r => setTimeout(r, 2000));
        }
        setPhase("failed");
    }, []);

    useEffect(() => {
        const sub = new URLSearchParams(window.location.search).get("subscription_id");
        if (sub) void confirm(sub); else void refreshAccount();
    }, [confirm]);

    const go = async (key: "monthly" | "yearly" | "portal", open: () => Promise<string>) => {
        setBusy(key);
        setError(null);
        if (key !== "portal") trackPro("pro_checkout_start", checkoutFeature());
        try { window.location.href = await open(); } catch (e) { setError(e instanceof Error ? e.message : "Could not open billing."); setBusy(null); }
    };

    if (phase === "confirming") {
        return (
            <Card className="pro-banner" role="status" aria-live="polite">
                <Spinner className="pro-banner-icon" size="lg" aria-label="Confirming your subscription" />
                <div><h2>Switching on Pro…</h2><p>We're confirming your subscription with Dodo Payments. This takes a few seconds; you can keep this page open.</p></div>
            </Card>
        );
    }

    if (account.status === "in" && account.pro) {
        const subscribed = account.source === "dodo";
        const until = account.proUntil;
        const trial = subscribed && account.trial === true && !!until;
        const ending = subscribed && account.renews === false && !!until;
        // Trial: say exactly when the first charge lands and how to avoid it. Cancelled: say it won't charge again.
        const chip = trial
            ? <Chip size="sm" variant="soft" color={ending ? "warning" : "accent"}><Chip.Label>{ending ? `Trial ends ${date(until)}` : `Free trial · ${daysLeft(until)} ${daysLeft(until) === 1 ? "day" : "days"} left`}</Chip.Label></Chip>
            : ending
            ? <Chip size="sm" variant="soft" color="warning"><Chip.Label>Ends {date(until)}</Chip.Label></Chip>
            : <Chip size="sm" variant="soft" color="success"><Chip.Label>{until ? `Renews ${date(until)}` : "Active"}</Chip.Label></Chip>;
        const Icon = trial ? Sparkles : Crown;
        return (
            <Card className={`pro-banner ${ending ? "pro-banner--warning" : "pro-banner--active"}`}>
                <Icon className="pro-banner-icon" size={28} aria-hidden="true" />
                <div className="pro-banner-body">
                    <div className="acct-head">
                        <h2>{trial ? "Your free trial is on" : "You have Pro"}</h2>
                        {chip}
                    </div>
                    {trial && !ending && <p>Everything below is unlocked. Your first payment is on <strong>{date(until)}</strong>. Cancel before then in Manage billing and you won't be charged.</p>}
                    {trial && ending && <p>You cancelled during the trial, so you won't be charged. Pro stays on until <strong>{date(until)}</strong>; subscribe again any time to keep it.</p>}
                    {!trial && ending && <p>Your subscription won't renew. Pro stays on until <strong>{date(until)}</strong>, then the account returns to the free plan.</p>}
                    {!trial && !ending && <p>Thanks for supporting NinjaType. Everything below is unlocked on this account.</p>}
                    <div className="acct-actions">
                        <KeyLink href="/history/" variant="primary">Sync history</KeyLink>
                        <KeyLink href="/training/">My training</KeyLink>
                        <KeyLink href="/custom-themes/">Custom themes</KeyLink>
                        {subscribed && <KeyButton isDisabled={busy !== null} onPress={() => { void go("portal", portalUrl); }}>{busy === "portal" ? "Opening…" : "Manage billing"}</KeyButton>}
                    </div>
                    {error && <Notice tone="danger" role="alert">{error}</Notice>}
                </div>
            </Card>
        );
    }

    // Plans render in every other state (including while the account loads and when it fails) so prices are always visible.
    const loading = account.status === "loading";
    const failed = account.status === "error";
    const signedOut = account.status === "out" || failed;
    const lapsed = account.status === "in" && account.source === "dodo";
    // New accounts (and visitors before sign-in) get the trial; a returning subscriber is billed from day one.
    const trialOffer = !(account.status === "in" && account.trialEligible === false);
    // The charge date depends on "today", so it only renders after mount (the server render is in the loading state).
    const chargeOn = loading ? null : date(new Date(Date.now() + TRIAL * DAY).toISOString());
    const plan = (key: "monthly" | "yearly", name: string, price: string, per: string, note: string, best?: boolean) => (
        <Card className="pro-plan" data-featured={best ? "true" : undefined}>
            <Card.Header>
                <div className="pro-plan-head">
                    <Card.Title>{name}</Card.Title>
                    {best && <Chip size="sm" variant="primary" color="accent"><Chip.Label>Save {SAVE}%</Chip.Label></Chip>}
                </div>
                <Card.Description>{note}</Card.Description>
            </Card.Header>
            <Card.Content>
                {trialOffer && <Chip size="sm" variant="soft" color="success" className="pro-trial-chip"><Gift size={12} aria-hidden="true" /><Chip.Label>{TRIAL} days free</Chip.Label></Chip>}
                <p className="pro-price">{price} <small>{per}</small></p>
                {trialOffer && <p className="pro-trial-note">{chargeOn ? `$0 today. First charge on ${chargeOn}.` : `$0 today, first charge after ${TRIAL} days.`}</p>}
            </Card.Content>
            <Card.Footer>
                {loading
                    ? <KeyButton variant={best ? "primary" : "secondary"} className="pro-plan-cta" isDisabled><Spinner size="sm" aria-hidden="true" /> Checking your account…</KeyButton>
                    : signedOut
                    ? <KeyLink href="/account/?next=/pro/" variant={best ? "primary" : "secondary"} className="pro-plan-cta">{trialOffer ? "Sign in to start your trial" : "Sign in to subscribe"}</KeyLink>
                    : <KeyButton variant={best ? "primary" : "secondary"} className="pro-plan-cta" isDisabled={busy !== null} onPress={() => { void go(key, () => checkoutUrl(key)); }}>{busy === key ? "Opening checkout…" : trialOffer ? `Start ${TRIAL}-day free trial` : `Subscribe ${key}`}</KeyButton>}
            </Card.Footer>
        </Card>
    );

    return (
        <div className="pro-stack">
            {phase === "failed" && (
                <Card className="pro-banner pro-banner--warning" role="alert">
                    <Clock className="pro-banner-icon" size={28} aria-hidden="true" />
                    <div className="pro-banner-body">
                        <h2>We haven't seen your subscription yet</h2>
                        <p>If you just subscribed, it can take a minute to arrive. You're only charged once, and nothing is charged during a free trial. Check again, or contact us if Pro doesn't turn on.</p>
                        <div className="acct-actions"><KeyButton variant="primary" onPress={() => { const s = new URLSearchParams(window.location.search).get("subscription_id"); if (s) void confirm(s); else setPhase("idle"); }}>Check again</KeyButton></div>
                    </div>
                </Card>
            )}
            {failed && (
                <Notice tone="warning" role="alert" title="We couldn't check your account"
                    actions={<KeyButton size="sm" onPress={() => { void refreshAccount(); }}>Try again</KeyButton>}>
                    {account.message !== "Could not load your account." ? `${account.message} ` : ""}You can still see the plans. Sign in or try again to subscribe or manage billing.
                </Notice>
            )}
            {account.status === "out" && (
                <Notice tone="accent" className="pro-signin-alert" title="Create a free account before you subscribe"
                    actions={<KeyLink href="/account/?mode=signup&next=/pro/" onClick={() => trackPro("pro_signup_click", checkoutFeature())} variant="primary" size="sm">Create account or sign in</KeyLink>}>
                    Pro is tied to your account, so that sync and billing follow you across devices. Sign up or sign in first, then come back to choose a plan.
                </Notice>
            )}
            {lapsed && phase !== "failed" && <Notice tone="warning" title="Your last subscription has ended">Subscribe again to get Pro back. The free trial is for a first subscription, so billing starts on the day you subscribe.</Notice>}
            <div className="pro-plans" id="pro-plans">
                {plan("yearly", "Yearly", `$${YEARLY}`, "per year", `$${(YEARLY / 12).toFixed(2)} a month, billed once a year`, true)}
                {plan("monthly", "Monthly", `$${MONTHLY}`, "per month", "Billed monthly, switch to yearly any time")}
            </div>
            {trialOffer && (
                <Card className="pro-trial" variant="secondary">
                    <Card.Content>
                        <h2 className="pro-plan-includes-title">How the free trial works</h2>
                        <ol className="pro-trial-steps">
                            <li><Sparkles size={16} aria-hidden="true" /><span><strong>Today</strong>Pro unlocks right away. Checkout asks for a card, but nothing is charged.</span></li>
                            <li><CalendarCheck size={16} aria-hidden="true" /><span><strong>Any day before {chargeOn ?? `day ${TRIAL}`}</strong>Cancel in Manage billing and you pay nothing.</span></li>
                            <li><Crown size={16} aria-hidden="true" /><span><strong>{chargeOn ?? `Day ${TRIAL}`}</strong>Your plan starts and the first payment is taken. The refund policy still applies to it.</span></li>
                        </ol>
                    </Card.Content>
                </Card>
            )}
            <Card className="pro-plan-includes">
                <Card.Content>
                    <h2 className="pro-plan-includes-title">Both plans include</h2>
                    <ul className="pro-checks pro-checks--cols">{PRO_INCLUDES.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                </Card.Content>
            </Card>
            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            <p className="pro-fineprint"><CircleCheck size={14} aria-hidden="true" /><span>{trialOffer && `${TRIAL}-day free trial on your first subscription; cancel before it ends and you pay nothing. `}Cancel any time from the billing portal. Payments are handled securely by Dodo Payments; we never see your card.{account.status === "out" && " You'll create a free account first."} By subscribing you agree to the <TextLink variant="underline" size="sm" href="/terms-of-service/">terms</TextLink> and the <TextLink variant="underline" size="sm" href="/refund-policy/">refund policy</TextLink>.</span></p>
        </div>
    );
}
