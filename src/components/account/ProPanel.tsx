import { useCallback, useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip, Spinner } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { Check, CircleCheck, Clock, Crown } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import { checkoutUrl, confirmSubscription, portalUrl } from "@/lib/accountApi";
import { $account, refreshAccount } from "@/store/account";
import { checkoutFeature, trackPro } from "@/lib/proEvents";
import { PRO_INCLUDES, PRO_PRICE, PRO_YEARLY_SAVING } from "./proContent";
import "@/styles/ui.css";
import "@/styles/pro.css";

const MONTHLY = PRO_PRICE.monthly;
const YEARLY = PRO_PRICE.yearly;
const SAVE = PRO_YEARLY_SAVING;
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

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
                <Spinner className="pro-banner-icon" size="lg" aria-label="Confirming payment" />
                <div><h2>Confirming your payment…</h2><p>This takes a few seconds. You can keep this page open.</p></div>
            </Card>
        );
    }

    if (account.status === "in" && account.pro) {
        const subscribed = account.source === "dodo";
        return (
            <Card className="pro-banner pro-banner--active">
                <Crown className="pro-banner-icon" size={28} aria-hidden="true" />
                <div className="pro-banner-body">
                    <div className="acct-head">
                        <h2>You have Pro</h2>
                        <Chip size="sm" variant="soft" color="success"><Chip.Label>{account.proUntil ? `Through ${date(account.proUntil)}` : "Active"}</Chip.Label></Chip>
                    </div>
                    <p>Thanks for supporting NinjaType. Everything below is unlocked on this account.</p>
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
                <p className="pro-price">{price} <small>{per}</small></p>
            </Card.Content>
            <Card.Footer>
                {loading
                    ? <KeyButton variant={best ? "primary" : "secondary"} className="pro-plan-cta" isDisabled><Spinner size="sm" aria-hidden="true" /> Checking your account…</KeyButton>
                    : signedOut
                    ? <KeyLink href="/account/?next=/pro/" variant={best ? "primary" : "secondary"} className="pro-plan-cta">Sign in to subscribe</KeyLink>
                    : <KeyButton variant={best ? "primary" : "secondary"} className="pro-plan-cta" isDisabled={busy !== null} onPress={() => { void go(key, () => checkoutUrl(key)); }}>{busy === key ? "Opening checkout…" : `Subscribe ${key}`}</KeyButton>}
            </Card.Footer>
        </Card>
    );

    return (
        <div className="pro-stack">
            {phase === "failed" && (
                <Card className="pro-banner pro-banner--warning" role="alert">
                    <Clock className="pro-banner-icon" size={28} aria-hidden="true" />
                    <div className="pro-banner-body">
                        <h2>We haven't seen your payment yet</h2>
                        <p>If you just paid, it can take a minute to arrive. Your card is only charged once. Check again, or contact us if Pro doesn't turn on.</p>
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
            {lapsed && phase !== "failed" && <Notice tone="warning" title="Your last subscription has ended">Subscribe again to get Pro back.</Notice>}
            <div className="pro-plans" id="pro-plans">
                {plan("yearly", "Yearly", `$${YEARLY}`, "per year", `$${(YEARLY / 12).toFixed(2)} a month, billed once a year`, true)}
                {plan("monthly", "Monthly", `$${MONTHLY}`, "per month", "Billed monthly, switch to yearly any time")}
            </div>
            <Card className="pro-plan-includes">
                <Card.Content>
                    <h2 className="pro-plan-includes-title">Both plans include</h2>
                    <ul className="pro-checks pro-checks--cols">{PRO_INCLUDES.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                </Card.Content>
            </Card>
            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            <p className="pro-fineprint"><CircleCheck size={14} aria-hidden="true" /><span>Cancel any time from the billing portal. Payments are handled securely by Dodo Payments; we never see your card.{account.status === "out" && " You'll create a free account first."} By subscribing you agree to the <TextLink variant="underline" size="sm" href="/terms-of-service/">terms</TextLink> and the <TextLink variant="underline" size="sm" href="/refund-policy/">refund policy</TextLink>.</span></p>
        </div>
    );
}
