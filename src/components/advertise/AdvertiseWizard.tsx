import { useCallback, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useStore } from "@nanostores/react";
import { Alert, Chip, Description, FieldError, Input, Label, Modal, Switch, TextField, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { ArrowLeft, ArrowRight, Check, CircleCheck, Eye, EyeOff, Hourglass, Link as LinkIcon, LoaderCircle, Lock, LogOut, ShieldCheck } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import { useAuthConfig, useCaptcha } from "@/components/account/SignupCaptcha";
import { CheckInbox } from "@/components/account/EmailFlows";
import TextLink from "@/components/ui/TextLink";
import { formatAdPrice, termById, type OrderKind, type TermId } from "@/lib/adPlans";
import { EMPTY_DETAILS, MAX_BRAND, MAX_DESCRIPTION, httpsUrl, validateDetails, type AdvertiserDetails, type DetailsErrors } from "@/lib/advertiserForm";
import { FieldError as ServerFieldError, MIN_PASSWORD, orderCheckoutUrl, confirmOrderPayment, enableAdvertiserFeatures, EmailNotVerifiedError, fetchOrders, saveOrder, submitOrder, signIn, signOut, signUp, validateCredentials, type AdvertiserRecord } from "@/lib/accountApi";
import { $account, refreshAccount } from "@/store/account";
import "@/styles/ui.css";
import "@/styles/advertise.css";

const TERMS_URL = "/advertisement-tnc.txt";
const REFUND_URL = "/advertisement-refund-policy.txt";
const STEPS = ["Account", "Details", "Payment", "Preview"] as const;
type Step = 1 | 2 | 3 | 4;

/** Numbered progress indicator. Completed steps show a check; the current step is announced to screen readers. */
function Stepper({ step }: { step: Step }) {
    return (
        <ol className="adv-wiz-steps" aria-label="Progress">
            {STEPS.map((label, i) => {
                const n = (i + 1) as Step;
                const state = n < step ? "done" : n === step ? "current" : "todo";
                return (
                    <li key={label} data-state={state} aria-current={state === "current" ? "step" : undefined}>
                        <span className="adv-wiz-dot">{state === "done" ? <Check size={14} aria-hidden="true" /> : n}</span>
                        <span className="adv-wiz-label">{label}<span className="sr-only">{state === "done" ? " (done)" : ""}</span></span>
                    </li>
                );
            })}
        </ol>
    );
}

/** The plan being bought, with its price. Shown on every step so the total is never a surprise. */
function Summary({ kind, termId, price, deal }: { kind: OrderKind; termId: TermId | null; price: number; deal: boolean }) {
    const t = termId ? termById(termId) : null;
    return (
        <div className="adv-order adv-wiz-order">
            <div>
                <div className="adv-order-name">{kind === "review" ? "Sponsored blog review" : "Always-visible sponsorship"}</div>
                <Chip size="sm" variant="soft" color="accent"><Chip.Label>{t ? `Renews ${t.cadence}` : "One time"}{deal ? " · Discounted" : ""}</Chip.Label></Chip>
            </div>
            <div className="adv-order-price">{formatAdPrice(price)}<small> USD</small></div>
        </div>
    );
}

/** How the sponsor will look on the results screen, built from the details entered so far. */
function SponsorPreview({ details, kind = "sponsorship" }: { details: AdvertiserDetails; kind?: OrderKind }) {
    const logo = httpsUrl(details.logoUrl);
    const [broken, setBroken] = useState(false);
    useEffect(() => setBroken(false), [logo]);
    return (
        <figure className="adv-wiz-preview">
            <figcaption>{kind === "review" ? "Submitted brand details (not the finished review)" : "Preview: results spotlight"}</figcaption>
            <div className="mock-sponsor">
                <span className="adv-wiz-logo">{logo && !broken ? <img src={logo} alt="" width={36} height={36} onError={() => setBroken(true)} referrerPolicy="no-referrer" /> : <LinkIcon size={16} aria-hidden="true" />}</span>
                <span className="mock-copy"><b>{details.brand.trim() || "Your brand"}</b><span className="adv-wiz-desc">{details.description.trim() || "Your short description appears here."}</span></span>
                <em>Sponsored</em>
            </div>
        </figure>
    );
}

function PasswordInput({ value, onChange, autoComplete, hint }: { value: string; onChange: (v: string) => void; autoComplete: string; hint?: string }) {
    const [show, setShow] = useState(false);
    return (
        <TextField name="password" type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={onChange} isRequired>
            <Label>Password</Label>
            <div className="acct-pw">
                <Input placeholder={`At least ${MIN_PASSWORD} characters`} />
                <button type="button" className="acct-pw-toggle" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
            </div>
            {hint && <Description>{hint}</Description>}
        </TextField>
    );
}

function ErrorAlert({ message }: { message: string }) {
    return (
        <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content><Alert.Title>Something went wrong</Alert.Title><Alert.Description>{message}</Alert.Description></Alert.Content>
        </Alert>
    );
}

/** Step 1: sign in or create an account and explicitly enable advertiser access. */
function AccountStep({ signedInEmail }: { signedInEmail?: string }) {
    const [mode, setMode] = useState<"signUp" | "signIn">("signUp");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [accepted, setAccepted] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const up = mode === "signUp";
    const needsCaptcha = !signedInEmail && up;
    const captcha = useCaptcha("signup", needsCaptcha);
    const emailOn = !!useAuthConfig()?.emailVerification;
    /** Set when the address must be confirmed before continuing ("sent" after sign-up, "unsent" after signing in unconfirmed). */
    const [verify, setVerify] = useState<"sent" | "unsent" | null>(null);
    /** Last password tried, kept only in memory so the inbox screen can sign in once the link is opened on another device. */
    const pending = useRef("");
    /** Confirmed elsewhere: this tab is now signed in, so finish the opt-in the user already accepted. */
    const confirmed = async () => {
        pending.current = "";
        try { await enableAdvertiserFeatures(); setVerify(null); }
        catch (e) { setVerify(null); setError(e instanceof Error ? e.message : "Could not continue. Try again."); }
        finally { await refreshAccount(); }
    };

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        if (!accepted || busy) return;
        const name = (email.split("@")[0] || "Advertiser").slice(0, 40);
        if (!signedInEmail) {
            const problem = validateCredentials({ email, password, name }, mode);
            if (problem) return setError(problem);
        }
        setBusy(true);
        setError(null);
        let authenticated = !!signedInEmail;
        try {
            if (!authenticated) {
                if (up) {
                    // The confirmation link signs the user in and returns here, where they accept advertiser access.
                    const { verify } = await signUp(email, password, name, captcha.token, "/advertise/");
                    pending.current = password;
                    setPassword("");
                    if (verify) { setVerify("sent"); return; }
                } else await signIn(email, password);
                authenticated = true;
                setPassword("");
            }
            await enableAdvertiserFeatures();
        } catch (e) {
            if (e instanceof EmailNotVerifiedError) { pending.current = password; setPassword(""); setVerify("unsent"); return; }
            setError(e instanceof Error ? e.message : "Could not continue. Try again.");
        } finally {
            if (needsCaptcha) captcha.consumed(); // tokens are single-use
            // If opt-in failed after sign-in, retain the session and retry only opt-in.
            if (authenticated) await refreshAccount();
            setBusy(false);
        }
    };

    if (verify) return <div className="acct-form adv-wiz-form">
        <h3 className="adv-wiz-title">Confirm your email to continue</h3>
        <CheckInbox email={email.trim()} callbackURL="/advertise/" sent={verify === "sent"} password={pending.current || undefined} onVerified={() => void confirmed()} />
        <div className="adv-wiz-actions"><KeyButton size="sm" variant="ghost" onPress={() => { pending.current = ""; setVerify(null); setError(null); }}>Back</KeyButton></div>
    </div>;

    return <form className="acct-form adv-wiz-form" onSubmit={submit} noValidate>
        <div>
            <h3 className="adv-wiz-title">{signedInEmail ? "Enable advertiser features" : up ? "Create an advertiser account" : "Sign in to enable advertiser features"}</h3>
            <p className="acct-note">{signedInEmail && <>Signed in as <b>{signedInEmail}</b>. </>}Advertiser access lets you manage sponsorship and sponsored blog review orders. It does not charge you, publish anything, or change your Pro subscription.</p>
        </div>
        {!signedInEmail && <>
            <ToggleButtonGroup className="key-group acct-switch" selectionMode="single" disallowEmptySelection aria-label="Create an account or sign in"
                isDisabled={busy} selectedKeys={new Set([mode])} onSelectionChange={keys => { const k = [...keys][0] as typeof mode | undefined; if (k) { setMode(k); setError(null); } }}>
                <ToggleButton id="signUp" className="key-btn key-btn--ghost">New account</ToggleButton>
                <ToggleButton id="signIn" className="key-btn key-btn--ghost">I have an account</ToggleButton>
            </ToggleButtonGroup>
            <TextField name="email" type="email" autoComplete="username" value={email} onChange={setEmail} isRequired isDisabled={busy}>
                <Label>Email</Label>
                <Input placeholder="you@company.com" spellCheck={false} />
            </TextField>
            <PasswordInput value={password} onChange={setPassword} autoComplete={up ? "new-password" : "current-password"} hint={up ? (emailOn ? `Use ${MIN_PASSWORD}+ characters. We'll email you a link to confirm your address.` : `Use ${MIN_PASSWORD}+ characters. There is no password reset yet, so keep it somewhere safe.`) : undefined} />
            {!up && emailOn && <p className="acct-note"><TextLink variant="muted" size="sm" href="/account/?mode=reset">Forgot password?</TextLink></p>}
        </>}
        <label className="adv-wiz-consent">
            <input type="checkbox" name="advertiserAccess" checked={accepted} onChange={event => setAccepted(event.currentTarget.checked)} required disabled={busy} />
            <span>I agree to enable advertiser features on my NinjaType account.</span>
        </label>
        {captcha.widget}
        {error && <ErrorAlert message={error} />}
        <div className="adv-wiz-actions adv-wiz-actions--end">
            <KeyButton type="submit" variant="primary" size="lg" isDisabled={!accepted || busy || !captcha.ready}>{busy ? "Please wait…" : <>Next<ArrowRight size={16} aria-hidden="true" /></>}</KeyButton>
        </div>
    </form>;
}

const FIELDS: { key: keyof AdvertiserDetails; label: string; placeholder: string; hint?: string; type?: string; autoComplete?: string; maxLength?: number }[] = [
    { key: "brand", label: "Brand name", placeholder: "Acme Keyboards", maxLength: MAX_BRAND },
    { key: "logoUrl", label: "Logo URL", placeholder: "https://acme.com/logo.png", type: "url", hint: "A direct https link to a PNG or SVG with a transparent background." },
    { key: "websiteUrl", label: "Official website URL", placeholder: "https://acme.com", type: "url" },
    { key: "landingUrl", label: "Dedicated landing-page URL", placeholder: "https://acme.com/ninjatype", type: "url", hint: "Where clicks go. A page made for NinjaType visitors converts best." },
    { key: "description", label: "Short description", placeholder: "Mechanical keyboards built for typists.", maxLength: MAX_DESCRIPTION },
    { key: "contactEmail", label: "Contact email", placeholder: "ads@acme.com", type: "email", autoComplete: "email", hint: "We use this to reach you about your listing." },
];

/** Step 2: the brand details that will appear on the site, saved to the advertiser account. */
function DetailsStep({ initial, kind, orderId, termId, email, preview, onBack, onSaved }: { initial: AdvertiserDetails; kind: OrderKind; orderId?: string; termId: TermId | null; email: string; preview: boolean; onBack: () => void; onSaved: (rec: AdvertiserRecord) => void }) {
    const [d, setD] = useState<AdvertiserDetails>(initial);
    const [errors, setErrors] = useState<DetailsErrors>({});
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const set = (key: keyof AdvertiserDetails) => (v: string) => { setD(p => ({ ...p, [key]: v })); setErrors(p => ({ ...p, [key]: undefined })); };

    const submit = async (event: SyntheticEvent) => {
        event.preventDefault();
        const { errors: found, clean } = validateDetails(d);
        setErrors(found);
        if (Object.keys(found).length) return setError("Check the highlighted fields.");
        setBusy(true);
        setError(null);
        try {
            onSaved(await saveOrder(kind, clean, termId, orderId));
        } catch (e) {
            if (e instanceof ServerFieldError) setErrors(e.fields as DetailsErrors);
            setError(e instanceof Error ? e.message : "Could not save your details. Try again.");
        } finally { setBusy(false); }
    };

    return (
        <form className="acct-form adv-wiz-form" onSubmit={submit} noValidate>
            <div>
                <h3 className="adv-wiz-title">{preview ? "Edit your preview" : kind === "review" ? "Tell us about your product" : "Tell us about your brand"}</h3>
                <p className="acct-note">{preview ? "Changes stay private until you submit them for review." : "Your details remain private until submitted and approved."} You signed in as <b>{email}</b>.</p>
            </div>
            <div className="adv-wiz-grid">
                {FIELDS.map(f => (
                    <TextField key={f.key} name={f.key} type={f.type} autoComplete={f.autoComplete ?? "off"} value={d[f.key]} onChange={set(f.key)} isRequired isInvalid={!!errors[f.key]} className={f.key === "description" || f.key === "logoUrl" ? "adv-wiz-wide" : undefined}>
                        <Label>{kind === "review" && f.key === "landingUrl" ? "Product or working sample URL" : f.label}</Label>
                        <Input placeholder={f.placeholder} maxLength={f.maxLength} />
                        {f.key === "description" ? <Description>{d.description.trim().length}/{MAX_DESCRIPTION} characters. One line, shown next to your logo.</Description> : f.hint && !errors[f.key] ? <Description>{kind === "review" && f.key === "landingUrl" ? "Link to the live product or a working sample for the review." : f.hint}</Description> : null}
                        <FieldError>{errors[f.key]}</FieldError>
                    </TextField>
                ))}
            </div>
            <SponsorPreview details={d} kind={kind} />
            {error && <ErrorAlert message={error} />}
            <div className="adv-wiz-actions">
                <KeyButton variant="ghost" onPress={onBack} isDisabled={busy}><ArrowLeft size={16} aria-hidden="true" />Back</KeyButton>
                <KeyButton type="submit" variant="primary" size="lg" isDisabled={busy}>{busy ? "Saving…" : <>{preview ? "Save preview" : "Continue to payment"}<ArrowRight size={16} aria-hidden="true" /></>}</KeyButton>
            </div>
        </form>
    );
}

/** Step 3: review and pay through Dodo's hosted checkout (we never see the card). */
function PaymentStep({ rec, onBack, paymentUnconfirmed, children }: { rec: AdvertiserRecord; onBack: () => void; paymentUnconfirmed: boolean; children: ReactNode }) {
    const cadence = rec.term ? termById(rec.term).cadence : null;
    const price = formatAdPrice(rec.priceUsd);
    const [agreed, setAgreed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const rows: [string, string][] = [["Brand", rec.brand], ["Logo", rec.logoUrl], ["Website", rec.websiteUrl], ["Landing page", rec.landingUrl], ["Description", rec.description], ["Contact", rec.contactEmail]];

    const pay = async () => {
        setBusy(true);
        setError(null);
        try { window.location.href = await orderCheckoutUrl(rec.kind, rec.id); } catch (e) { setError(e instanceof Error ? e.message : "Could not open the payment page."); setBusy(false); }
    };

    return <>
        <Modal.Body className="adv-wiz-body">
            <div className="adv-wiz">
                {children}
                <div className="adv-wiz-form">
                    <div>
                        <h3 className="adv-wiz-title">Review and pay</h3>
                        <p className="acct-note">{cadence ? <>Pay <b>{price} USD {cadence}</b>, starting today. Your subscription renews at this rate until cancelled or it ends. Email us before your next billing date to stop renewal.</> : "This is a one-time payment for a sponsored blog review."}</p>
                    </div>
                    <dl className="adv-wiz-review">
                        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                    </dl>
                    <SponsorPreview details={rec} kind={rec.kind} />
                    <Alert status="accent">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Title>Manual verification before going live</Alert.Title>
                            <Alert.Description>After payment, edit your private preview and submit it for manual review. Nothing is published automatically.{rec.term ? " Your billing period starts at checkout; your ad will not appear until approved." : " We will review the product and publish an honest, labelled review."}</Alert.Description>
                        </Alert.Content>
                    </Alert>
                    <p className="adv-wiz-secure"><ShieldCheck size={14} aria-hidden="true" />{rec.checkoutLocked ? "Your order is locked while checkout is open. Contact us if you need to change it." : "Payments are handled by Dodo Payments. We never see your card."}</p>
                </div>
            </div>
        </Modal.Body>
        <Modal.Footer className="adv-wiz-payment-footer">
            <Switch isSelected={agreed} onChange={setAgreed}>
                <Switch.Control><Switch.Thumb /></Switch.Control>
                <Switch.Content><Label>{cadence ? `I authorize recurring billing of ${price} USD ${cadence} (plus applicable tax) and agree to the ` : "I agree to the "} <TextLink variant="underline" size="sm" href={TERMS_URL}>advertising terms</TextLink> and <TextLink variant="underline" size="sm" href={REFUND_URL}>refund policy</TextLink>.</Label></Switch.Content>
            </Switch>
            {error && <ErrorAlert message={error} />}
            <div className="adv-wiz-actions">
                <KeyButton variant="ghost" onPress={onBack} isDisabled={busy || rec.checkoutLocked}><ArrowLeft size={16} aria-hidden="true" />Edit details</KeyButton>
                <KeyButton variant="primary" size="lg" isDisabled={!agreed || busy || paymentUnconfirmed} onPress={() => { void pay(); }}>{busy ? "Opening payment…" : <><Lock size={15} aria-hidden="true" />{cadence ? `Subscribe · ${price} USD` : `Pay ${price} USD`}</>}</KeyButton>
            </div>
        </Modal.Footer>
    </>;
}

/** Private preview and submission. Nothing is published from this screen. */
function PreviewPanel({ rec, onEdit, onSubmitted }: { rec: AdvertiserRecord; onEdit: () => void; onSubmitted: (r: AdvertiserRecord) => void }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const submit = async () => {
        setBusy(true); setError(null);
        try { onSubmitted(await submitOrder(rec.kind, rec.id)); void refreshAccount(); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not submit your order."); }
        finally { setBusy(false); }
    };
    return <div className="adv-wiz-form">
        <Chip size="sm" color="warning" variant="soft"><Chip.Label>Preview mode · not public</Chip.Label></Chip>
        <h3 className="adv-wiz-title">Review your details before submitting</h3>
        <p className="acct-note">This is a preview of the details, not a published {rec.kind === "review" ? "blog post" : "advertisement"}. Edit them as needed, then send them to our team for review.</p>
        {rec.reviewNote && <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Title>Changes requested</Alert.Title><Alert.Description>{rec.reviewNote}</Alert.Description></Alert.Content></Alert>}
        <SponsorPreview details={rec} kind={rec.kind} />
        <dl className="adv-wiz-review">{([["Brand",rec.brand],["Logo",rec.logoUrl],["Website",rec.websiteUrl],[rec.kind === "review" ? "Product" : "Landing page",rec.landingUrl],["Description",rec.description],["Contact",rec.contactEmail]] as [string,string][]).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {error && <ErrorAlert message={error} />}
        <div className="adv-wiz-actions"><KeyButton variant="ghost" onPress={onEdit} isDisabled={busy}>Edit details</KeyButton><KeyButton variant="primary" onPress={() => void submit()} isDisabled={busy}>{busy ? "Submitting…" : "Submit for review"}</KeyButton></div>
    </div>;
}

function SponsorshipBilling({ rec }: { rec: AdvertiserRecord }) {
    if (!rec.billingStatus || !rec.term) return null;
    const date = rec.billingPeriodEnd ? new Date(rec.billingPeriodEnd).toLocaleDateString(undefined, { timeZone: "UTC" }) : null;
    return <p className="acct-note">{rec.billingStatus === "active" ? rec.cancelAtPeriodEnd ? `Renewal cancelled${date ? ` · paid through ${date} UTC` : ""}` : `Renews at ${formatAdPrice(rec.priceUsd)} USD ${termById(rec.term).cadence}${date ? ` · next billing date ${date} UTC` : ""}` : `Billing status: ${rec.billingStatus === "terms_mismatch" ? "needs attention" : rec.billingStatus.replaceAll("_", " ")}. Contact us for help.`}</p>;
}

function StatusPanel({ rec, onClose }: { rec: AdvertiserRecord; onClose: () => void }) {
    const title = rec.status === "submitted" ? "Submitted for review" : rec.status === "active" ? "Published" : "Listing declined";
    return <div className="adv-wiz-status" role="status">
        {rec.status === "active" ? <CircleCheck size={34} aria-hidden="true" /> : <Hourglass size={34} aria-hidden="true" />}
        <h3 className="adv-wiz-title">{title}</h3>
        <p className="acct-note">{rec.status === "submitted" ? "Your details are locked while our team reviews them. Nothing is published automatically." : rec.status === "active" ? "Your listing has been published by our team." : "Please contact us about your listing or the refund policy."}</p>
        <Summary kind={rec.kind} termId={rec.term} price={rec.priceUsd} deal={rec.deal} />
        <SponsorshipBilling rec={rec} />
        <KeyButton variant="primary" onPress={onClose}>Done</KeyButton>
    </div>;
}

/** Account → details → payment → private preview, for either type of order. */
export default function AdvertiseWizard({ kind, termId, deal, price, paymentId, edit, orderId, buyReview, onClose }: { kind: OrderKind; termId: TermId | null; deal: boolean; price: number; paymentId: string | null; edit: boolean; orderId: string | null; buyReview: boolean; onClose: () => void }) {
    const account = useStore($account);
    const [step, setStep] = useState<Step | null>(null);
    const [rec, setRec] = useState<AdvertiserRecord | null | undefined>(undefined);
    const [phase, setPhase] = useState<"idle" | "confirming" | "failed">(paymentId ? "confirming" : "idle");
    const [loadError, setLoadError] = useState<string | null>(null);
    const started = useRef(false);
    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    const hasAccess = account.status === "in" && !!account.advertiser;
    const load = useCallback(async () => {
        try {
            const selectOrder = async () => {
                const orders = (await fetchOrders()).filter(o => o.kind === kind);
                if (orderId) {
                    const selected = orders.find(o => o.id === orderId);
                    if (!selected) throw new Error("This order was not found in your account.");
                    return selected;
                }
                if (paymentId && orders.length > 1) throw new Error("Open the corresponding order from your advertiser profile to check its status.");
                return (buyReview ? orders.find(o => o.status === "pending_payment") : orders[0]) ?? null;
            };
            if (paymentId) {
                for (let attempt = 0; attempt < 5; attempt++) {
                    await confirmOrderPayment(paymentId);
                    const order = await selectOrder();
                    if (order && order.status !== "pending_payment") {
                        setRec(order); setPhase("idle"); setStep(4); history.replaceState(null, "", window.location.pathname); void refreshAccount(); return;
                    }
                    await new Promise(res => setTimeout(res, 2000));
                }
                setPhase("failed");
            }
            const order = await selectOrder();
            const editPreview = edit && (order?.status === "paid" || order?.status === "changes_requested");
            setRec(order); setStep(order && order.status !== "pending_payment" ? (editPreview ? 2 : 4) : order?.checkoutLocked ? 3 : 2);
        } catch (e) { setLoadError(e instanceof Error ? e.message : "Could not load your order."); setPhase("failed"); }
    }, [paymentId, kind, edit, orderId, buyReview]);
    useEffect(() => { if (hasAccess && !started.current) { started.current = true; void load(); } }, [hasAccess, load]);

    if (account.status === "error") return <Modal.Body className="adv-wiz-body"><ErrorAlert message={account.message} /></Modal.Body>;
    if (loadError) return <Modal.Body className="adv-wiz-body"><ErrorAlert message={loadError} /></Modal.Body>;
    if (account.status === "loading" || (hasAccess && (rec === undefined || phase === "confirming"))) return <Modal.Body className="adv-wiz-body"><p className="adv-wiz-loading" role="status"><LoaderCircle className="acct-spin" size={18} aria-hidden="true" />{phase === "confirming" ? "Confirming your payment…" : "Loading…"}</p></Modal.Body>;
    if (hasAccess && rec && ["submitted", "active", "rejected"].includes(rec.status)) return <Modal.Body className="adv-wiz-body"><StatusPanel rec={rec} onClose={onClose} /></Modal.Body>;
    const preview = !!rec && (rec.status === "paid" || rec.status === "changes_requested");
    const current: Step = !hasAccess ? 1 : preview && step !== 2 ? 4 : step ?? 1;
    const effectiveTerm = kind === "review" ? null : rec && (rec.checkoutLocked || rec.status !== "pending_payment") ? rec.term : termId ?? rec?.term ?? "year";
    const overview = <>
        <Stepper step={current} />
        {phase === "failed" && <Alert status="warning" role="alert"><Alert.Indicator /><Alert.Content><Alert.Title>Payment not confirmed yet</Alert.Title><Alert.Description>If you just paid, do not pay again. Reopen this page shortly or contact us.</Alert.Description></Alert.Content></Alert>}
        <Summary kind={kind} termId={effectiveTerm} price={rec && (current >= 3 || rec.checkoutLocked || rec.status !== "pending_payment" || !termId) ? rec.priceUsd : price} deal={rec && (current >= 3 || rec.checkoutLocked || rec.status !== "pending_payment" || !termId) ? rec.deal : deal} />
    </>;
    if (current === 3 && rec) return <PaymentStep rec={rec} paymentUnconfirmed={phase === "failed"} onBack={() => setStep(2)}>{overview}</PaymentStep>;
    return <Modal.Body key={current} className="adv-wiz-body"><div className="adv-wiz">
        {overview}
        {current === 1 && <AccountStep signedInEmail={account.status === "in" ? account.user.email : undefined} />}
        {current === 2 && account.status === "in" && <>
            <DetailsStep key={rec?.id ?? "new"} orderId={rec?.id} initial={rec ?? { ...EMPTY_DETAILS, contactEmail: account.user.email }} kind={kind} termId={effectiveTerm} email={account.user.email} preview={preview} onBack={preview ? () => setStep(4) : onClose} onSaved={r => { setRec(r); setStep(preview ? 4 : 3); void refreshAccount(); }} />
            {!preview && <p className="adv-wiz-switch"><KeyButton size="sm" variant="ghost" onPress={() => { void signOut().then(async () => { started.current = false; setRec(undefined); setStep(1); await refreshAccount(); }); }}><LogOut size={14} aria-hidden="true" />Use a different account</KeyButton></p>}
        </>}
        {current === 4 && rec && preview && <PreviewPanel rec={rec} onEdit={() => setStep(2)} onSubmitted={setRec} />}
    </div></Modal.Body>;
}
