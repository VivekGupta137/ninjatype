import { useEffect, useState, type ReactNode } from "react";
import { Accordion, Card, Chip, Modal, useOverlayState } from "@heroui/react";
import { Bot, Check, ChevronDown, Eye, GraduationCap, Info, Keyboard, Megaphone, Mouse, NotebookPen } from "lucide-react";
import CloudflareLogo from "~icons/logos/cloudflare-icon";
import AdvertiseWizard from "./AdvertiseWizard";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import YouTubeEmbed from "@/components/ui/YouTubeEmbed";
import { FIRST_WINDOW_LAST_MS, formatAdPrice, REVIEW, TERMS, isOrderKind, windowEnd, type OrderKind, type Term } from "@/lib/adPlans";
import { useStore } from "@nanostores/react";
import { $account } from "@/store/account";

const dealDate = (end: number) => new Date(end - 1).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
const perMonth = (t: Term, price = t.price) => price / t.months;
const saving = (t: Term, deal: boolean) => {
    const p = (x: Term) => perMonth(x, deal ? x.price : x.regular);
    return Math.round((1 - p(t) / p(TERMS[0])) * 100);
};
const dealOff = (t: Term) => Math.round((1 - t.price / t.regular) * 100);

/** Current deal window, set after mount so server and client markup match. */
function useDealClock() {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        setNow(Date.now());
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    const end = now === null ? windowEnd(FIRST_WINDOW_LAST_MS) : windowEnd(now);
    return { active: end !== null, end, left: end === null || now === null ? null : Math.max(0, end - now) };
}

/** Ticking days / hours / minutes / seconds tiles. Shows placeholders until mounted so server and client markup match. */
function Countdown({ left }: { left: number | null }) {
    const t = left === null ? null : Math.floor(left / 1000);
    const vals = t === null ? null : [Math.floor(t / 86400), Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60];
    const units = ["days", "hrs", "min", "sec"];
    return (
        <div className="adv-countdown" role="timer" aria-label={vals ? `${vals[0]} days, ${vals[1]} hours, ${vals[2]} minutes left` : "Time left"}>
            {units.map((u, i) => (
                <div key={u} className="adv-cd-unit">
                    <b aria-hidden="true">{vals ? String(vals[i]).padStart(2, "0") : "--"}</b>
                    <small>{u}</small>
                </div>
            ))}
        </div>
    );
}

/** Date-based: names the last day of the current 3-day window. */
function DealEnds({ end }: { end: number | null }) {
    if (end === null) return null;
    return <span className="adv-deal-ends">Ends {dealDate(end)} · 11:59 PM PT</span>;
}

const SHARED_NOTE = "Each ad space is shared by all current sponsors and shows one sponsor at a time, in rotation. We don't disclose or cap the number of sponsors in a space.";
const TERMS_URL = "/advertisement-tnc.txt";
const REFUND_URL = "/advertisement-refund-policy.txt";

/** Opens the live site with a sample sponsor in both spots (see resolvePreview). */
const PREVIEW_URL = "/?preview=ads";

const PLACEMENTS = [
    {
        id: "footer", name: "Footer strip", tag: "Every standard page", previewNote: "Look at the bottom of the page",
        text: "A single line at the bottom of the page: ninjatype × your brand. Hover or focus it to see your tagline in a card, and click through to your site.",
        points: ["Name and a short tagline (about 60 characters)", "Shown on pages with the standard site footer", "Static, quiet and never in the typing area"],
    },
    {
        id: "results", name: "Results spotlight", tag: "After every session", previewNote: "Finish a short test to see it",
        text: "A sponsor card on the results screen, shown when someone finishes a typing practice or a Ghost Race. Your logo, name, description and link.",
        points: ["Logo, name and a one-line description", "Typing practice and Ghost Race results", "Appears only after the session, never while typing"],
    },
] as const;

const INCLUDED = [
    "Both placements: footer strip and results spotlight",
    "Click-through links with UTM tags",
    "Private preview before submission for review",
    "Labelled as sponsored, no popups or video",
];

const CATEGORIES = [
    { label: "Keyboards", text: "Mechanical, ergonomic and typing keyboards", Icon: Keyboard },
    { label: "Ergonomic gear", text: "Mice, wrist rests, chairs, desks and stands", Icon: Mouse },
    { label: "Productivity & note-taking", text: "Apps and tools for focus, planning and notes", Icon: NotebookPen },
    { label: "Developer & AI tools", text: "Editors, APIs, coding and AI assistants", Icon: Bot },
    { label: "Exam & job prep", text: "Courses, test prep and career platforms", Icon: GraduationCap },
];


const BLOG_PRICE = REVIEW.price;
const BLOG_REGULAR = REVIEW.regular;
const BLOG_POINTS = [
    "We use your live product or a working sample you provide",
    "Written for typing, productivity and developer readers",
    "Clearly labelled as sponsored, with a link to your site",
    "No planned end date, searchable and shareable",
];

const PROCESSING_NOTE = "After you submit your paid preview, please allow up to 3 days for manual review. An ad appears only if approved.";

const docLink = (href: string, text: string) => <a className="adv-doc-link" href={href} target="_blank" rel="noopener noreferrer">{text}</a>;

const FAQS: [string, ReactNode][] = [
    ["How long until my ad goes live?", `${PROCESSING_NOTE} Your sponsorship billing period starts at checkout; your ad starts showing only after approval.`],
    ["Will ads interrupt typing?", "No. There are no popups, banners or video. The results spotlight appears only after a session is finished, and the footer strip is one static line."],
    ["How often will I be billed?", "Choose recurring billing every month, every 3 months, or every year. Your first billing period starts at checkout. Sponsored blog reviews are one-time purchases."],
    ["Does a booking renew automatically?", "Sponsorships renew automatically at the same price shown at checkout, including any promotional rate, until cancelled or the subscription ends. Email us before your next billing date to stop renewal."],
    ["Can I cancel a booking?", "Yes, at any time by email. Cancelling before your ad is live and before we have started work on it gives a refund. Cancelling a running booking stops the placement but does not give a refund, including on 3-month and 1-year plans."],
    ["Can I get a refund?", <>Payments are final except in a few cases: you cancel before the ad is live, we end a running sponsorship and you have not breached the terms (refunded pro rata for the unused days), or a change to the terms that you do not accept. A blog review is non-refundable once we start testing or writing. See the {docLink(REFUND_URL, "refund policy")} for every case and worked examples.</>],
    ["How are refunds paid?", <>Every refund has a processing fee of 5% of the total you paid deducted from it, and taxes or bank charges are not refunded. Refunds are paid in USD by card through a payment link or checkout that you provide, not back to the original payment method. Details are in the {docLink(REFUND_URL, "refund policy")}.</>],
    ["What does the sponsorship include?", "Always-visible placement means both spots: the footer strip and the results spotlight. They are sold together, in the same plan."],
    ["Can I preview my ad?", "You can preview your details in the order form. After payment, edit your private preview and submit it for manual review before publication."],
    ["What details do I need?", "Your logo URL, official website, landing-page URL, brand name, short description and contact email. For a blog review, provide a live product or working sample URL."],
    ["How does the blog review work?", "You give us a live product or a working sample. We use it, then publish an honest, clearly labelled review. You can request factual corrections but not approve the opinion."],
    ["Who can advertise?", "Keyboards, ergonomic gear, productivity and note-taking tools, developer and AI tools, and exam and job prep platforms. We may decline anything outside these categories or misleading, and can pause or remove an ad that breaks the advertising terms."],
    ["Where do the stats come from?", "Total visits and pageviews are the last 30 days of first-party analytics from Cloudflare, refreshed regularly. They are site-wide figures, not the number of times one sponsor's ad is shown."],
    ["Is the ad space exclusive to me?", `No. ${SHARED_NOTE} So your ad is not shown on every page view or after every session, and your share of the rotation changes as sponsors join or leave.`],
];

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2).replace(/\.?0+$/, "")}k` : String(n));

function StatCard({ label, value }: { label: string; value: number }) {
    return (
        <Card className="adv-stat" role="img" aria-label={`${label}: ${value.toLocaleString("en-US")} in the last 30 days`}>
            <div className="adv-stat-text">
                <div className="adv-stat-label">{label}</div>
                <div className="adv-stat-value">{fmt(value)}</div>
                <div className="adv-stat-source">
                    <CloudflareLogo width={20} height={20} aria-hidden="true" />
                    <span>Data from Cloudflare Analytics · last 30 days</span>
                </div>
            </div>
        </Card>
    );
}

function Mock({ id }: { id: string }) {
    return (
        <div className="adv-mock" aria-hidden="true">
            {id === "results" ? (
                <div className="mock-screen">
                    <div className="mock-result"><b>87</b><span>wpm</span><b>98%</b><span>acc</span></div>
                    <div className="mock-sponsor"><span className="mock-logo">logo</span><span className="mock-copy"><b>Your brand</b><i /></span><em>Sponsored</em></div>
                </div>
            ) : (
                <div className="mock-screen">
                    <div className="mock-body" />
                    <div className="mock-strip-row">
                        <span className="mock-line" />
                        <span className="mock-strip"><Info size={12} /><span>ninjatype ×</span><b>Your brand</b><span>↗</span></span>
                        <span className="mock-line" />
                    </div>
                </div>
            )}
        </div>
    );
}

export default function AdvertiseContent({ stats }: { stats: { last30daysVisitors: number; last30daysPageViews: number } }) {
    const [data, setData] = useState(stats);
    const account = useStore($account);
    const [order, setOrder] = useState<{ kind: OrderKind; term: Term | null; paymentId: string | null; edit: boolean; orderId: string | null; buyReview: boolean } | null>(null);
    const wizard = useOverlayState({ onOpenChange: open => { if (!open) setOrder(null); } });

    useEffect(() => {
        fetch("/info/stats.json").then(r => (r.ok ? r.json() : null)).then(d => {
            if (d && typeof d.last30daysVisitors === "number" && typeof d.last30daysPageViews === "number") setData(d);
        }).catch(() => {});
    }, []);

    const openOrder = (kind: OrderKind, term: Term | null, paymentId: string | null = null, edit = false, orderId: string | null = null, buyReview = false) => { setOrder({ kind, term, paymentId, edit, orderId, buyReview }); wizard.open(); };

    // Dodo sends the customer back to /advertise/?payment_id=...: reopen the purchase flow to confirm it.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const kind = params.get("ad_kind") === "review" ? "review" : "sponsorship";
        const subscriptionId = params.get("subscription_id");
        const paymentId = params.get("payment_id");
        const orderId = params.get("order");
        if (kind === "sponsorship" && subscriptionId && /^sub_\w+$/.test(subscriptionId)) openOrder(kind, null, subscriptionId, false, orderId);
        else if (paymentId && /^pay_\w+$/.test(paymentId)) openOrder(kind, null, paymentId, false, orderId);
        else {
            const manage = params.get("manage");
            if (isOrderKind(manage)) openOrder(manage, null, null, params.get("edit") === "1", orderId);
            else if (params.get("buy") === "review") openOrder("review", null, null, false, null, true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const { active: dealActive, end: dealEnd, left: dealLeft } = useDealClock();
    const blogPrice = dealActive ? BLOG_PRICE : BLOG_REGULAR;
    const priceOf = (t: Term) => (dealActive ? t.price : t.regular);

    return (
        <>
            {dealActive && (
                <aside id="blackfriday" className="adv-deal-banner" aria-label="Black Friday deal">
                    <div className="adv-deal-text">
                        <Chip size="sm" color="danger" variant="primary">Black Friday deal</Chip>
                        <p><b>Up to 75% off every sponsorship plan</b> · next 3 days only</p>
                    </div>
                    <Countdown left={dealLeft} />
                    <KeyLink size="sm" variant="primary" href="#pricing">See deal prices</KeyLink>
                </aside>
            )}
            <section className="adv-hero">
                <div className="adv-hero-text">
                <Chip size="sm" variant="soft">For publishers &amp; marketing teams</Chip>
                <h1>Advertise on NinjaType</h1>
                <p className="adv-lede">Reach people who practise typing every day, with no popups, banners or anything that gets between them and the keyboard.</p>
                </div>
                <YouTubeEmbed id="G0CvoJkM1m0" title="NinjaType.com: a quick tour" />
            </section>

            {account.status === "in" && account.advertiser && <section aria-label="Your advertiser orders" className="adv-wiz-form">
                <h2>Your advertiser orders</h2>
                <p className="acct-note">{Object.keys(account.advertiser.orders).length ? "Manage your private previews and review status." : "Advertiser features are enabled. Choose a sponsorship or blog review below to start your first order."}</p>
                <div className="adv-wiz-actions">{(["sponsorship", "review"] as const).filter(k => account.advertiser?.orders[k]).map(k => <KeyButton key={k} onPress={() => openOrder(k, null)}>{k === "review" ? "Blog review" : "Sponsorship"} · {account.advertiser?.orders[k]?.replaceAll("_", " ")}</KeyButton>)}</div>
            </section>}
            <section aria-label="Audience stats" className="adv-stats">
                <StatCard label="Total visits" value={data.last30daysVisitors} />
                <StatCard label="Pageviews" value={data.last30daysPageViews} />
            </section>

            <section aria-labelledby="where-title">
                <div className="adv-intro">
                    <h2 id="where-title">Always-visible placement</h2>
                    <p className="adv-lede">One sponsorship, two spots: the site footer and every results screen. Never in the typing area.</p>
                </div>
                <div className="adv-grid">
                    {PLACEMENTS.map(p => (
                        <Card key={p.id} className="adv-pack">
                            <Mock id={p.id} />
                            <Card.Header>
                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                    <Card.Title>{p.name}</Card.Title>
                                    <Chip size="sm" variant="soft" color="accent">{p.tag}</Chip>
                                </div>
                                <Card.Description>{p.text}</Card.Description>
                            </Card.Header>
                            <Card.Content>
                                <ul className="adv-checks">{p.points.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                            </Card.Content>
                            <Card.Footer>
                                <div className="adv-preview">
                                    <div className="adv-preview-actions">
                                        <KeyLink variant="primary" href="#pricing">Buy</KeyLink>
                                        <KeyLink href={PREVIEW_URL} target="_blank" rel="noopener">
                                            <Eye size={16} aria-hidden="true" />Preview live<span className="sr-only"> (opens in a new tab)</span>
                                        </KeyLink>
                                    </div>
                                    <p className="adv-preview-note"><Info size={13} aria-hidden="true" />{p.previewNote}</p>
                                </div>
                            </Card.Footer>
                        </Card>
                    ))}
                </div>
            </section>

            <section id="pricing" aria-labelledby="packs-title">
                <div className="adv-intro">
                    <h2 id="packs-title">Pricing</h2>
                    <p className="adv-lede">Pick a length. Both placements are included, and longer plans cost less per month.</p>
                    {dealActive && (
                        <div className="adv-deal-note">
                            <div className="adv-deal-note-text">
                                <Chip size="sm" color="danger" variant="primary">Black Friday</Chip>
                                <p><b>Deal prices valid for the next 3 days only.</b></p>
                                <DealEnds end={dealEnd} />
                            </div>
                            <Countdown left={dealLeft} />
                        </div>
                    )}
                </div>
                <div className="adv-plans">
                    {TERMS.map(t => {
                        const off = saving(t, dealActive);
                        const best = t.id === "year";
                        return (
                            <Card key={t.id} className="adv-plan" data-featured={best}>
                                <Card.Header>
                                    <div className="flex items-center justify-between gap-3 flex-wrap">
                                        <Card.Title>{t.label}</Card.Title>
                                        {dealActive ? <Chip size="sm" color="danger" variant="soft">Black Friday −{dealOff(t)}%</Chip> : best ? <Chip size="sm" variant="primary" color="accent">Best value</Chip> : off > 0 ? <Chip size="sm" color="success" variant="soft">Save {off}%</Chip> : <Chip size="sm" variant="soft">No commitment</Chip>}
                                    </div>
                                </Card.Header>
                                <Card.Content>
                                    <p className="adv-price">
                                        {dealActive && <s className="adv-price-old"><span className="sr-only">Regular price </span>{formatAdPrice(t.regular)}</s>}
                                        <span className="adv-price-now">{formatAdPrice(priceOf(t))}</span><small> USD</small>
                                    </p>
                                    <p className="adv-meta">
                                        <span>Renews {t.cadence}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>{formatAdPrice(perMonth(t, priceOf(t)))} / month</span>
                                        {best && off > 0 && <Chip size="sm" color="success" variant="soft">Save {off}%</Chip>}
                                    </p>
                                </Card.Content>
                                <Card.Footer>
                                    <KeyButton variant={best ? "primary" : "secondary"} fullWidth onPress={() => openOrder("sponsorship", t)}>Buy now</KeyButton>
                                </Card.Footer>
                            </Card>
                        );
                    })}
                </div>
                <Card className="adv-included">
                    <Card.Content>
                        <h3>Included in every plan</h3>
                        <ul className="adv-checks adv-checks--cols">{INCLUDED.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                        <p className="adv-note">{SHARED_NOTE}</p>
                    </Card.Content>
                </Card>
            </section>

            <section aria-labelledby="blog-title">
                <Card>
                    <Card.Content>
                        <div className="adv-blog-row">
                            <div className="adv-blog-main">
                                <div className="flex items-center flex-wrap gap-2">
                                    <Chip size="sm" variant="soft" className="self-start">One-time · Standalone or add-on</Chip>
                                    {dealActive && <Chip size="sm" color="danger" variant="soft">Black Friday −{Math.round((1 - BLOG_PRICE / BLOG_REGULAR) * 100)}%</Chip>}
                                </div>
                                <h2 id="blog-title">Sponsored blog review</h2>
                                <p className="adv-lede">An honest, hands-on review of your product, published on the NinjaType blog. Buy it on its own or add it to the always-visible sponsorship.</p>
                                <ul className="adv-checks">{BLOG_POINTS.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
                            </div>
                            <div className="adv-blog-buy">
                                <p className="adv-price">
                                    {dealActive && <s className="adv-price-old"><span className="sr-only">Regular price </span>{formatAdPrice(BLOG_REGULAR)}</s>}
                                    <span className="adv-price-now">{formatAdPrice(blogPrice)}</span><small> USD</small>
                                </p>
                                <p className="adv-meta mb-2">One time · no subscription</p>
                                <KeyButton variant="primary" onPress={() => openOrder("review", null, null, false, null, true)}>Buy review</KeyButton>
                            </div>
                        </div>
                    </Card.Content>
                </Card>
            </section>

            <section aria-labelledby="cats-title">
                <div className="adv-section-head"><h2 id="cats-title">Who can advertise</h2></div>
                <p className="adv-lede mb-4">We keep ads relevant to our users. Ads must relate to one of these categories:</p>
                <div className="adv-cats">
                    {CATEGORIES.map(({ label, text, Icon }) => (
                        <Card key={label} className="adv-cat">
                            <Icon size={20} aria-hidden="true" />
                            <div>
                                <div className="adv-cat-name">{label}</div>
                                <p>{text}</p>
                            </div>
                        </Card>
                    ))}
                </div>
            </section>

            <section aria-labelledby="faq-title">
                <div className="adv-section-head"><h2 id="faq-title">FAQ</h2></div>
                <Accordion variant="surface">
                    {FAQS.map(([question, answer]) => (
                        <Accordion.Item key={question}>
                            <Accordion.Heading>
                                <Accordion.Trigger>
                                    {question}
                                    <Accordion.Indicator><ChevronDown /></Accordion.Indicator>
                                </Accordion.Trigger>
                            </Accordion.Heading>
                            <Accordion.Panel><Accordion.Body>{answer}</Accordion.Body></Accordion.Panel>
                        </Accordion.Item>
                    ))}
                </Accordion>
            </section>

            <p className="adv-terms-line">All bookings are subject to the <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">advertising terms &amp; conditions</a> and the <a href={REFUND_URL} target="_blank" rel="noopener noreferrer">refund policy</a>.</p>

            <Modal state={wizard}>
                <Modal.Backdrop>
                    <Modal.Container scroll="inside">
                        <Modal.Dialog className="adv-modal adv-wiz-dialog" aria-label="Advertiser order">
                            <Modal.CloseTrigger />
                            <Modal.Header>
                                <Modal.Icon><Megaphone /></Modal.Icon>
                                <Modal.Heading>{order?.kind === "review" ? "Sponsored blog review" : "Your sponsorship"}</Modal.Heading>
                                <p className="adv-modal-sub">Enable advertiser features, add your details and submit your private preview for review.</p>
                            </Modal.Header>
                            {order && <AdvertiseWizard kind={order.kind} termId={order.term?.id ?? null} deal={dealActive} price={order.kind === "review" ? blogPrice : order.term ? priceOf(order.term) : 0} paymentId={order.paymentId} edit={order.edit} orderId={order.orderId} buyReview={order.buyReview} onClose={wizard.close} />}
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>

        </>
    );
}
