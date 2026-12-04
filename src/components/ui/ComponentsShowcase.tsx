import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
    Avatar, Card, Chip, ColorSwatch, Kbd, Label, Separator, Skeleton,
    Spinner, Switch, Tabs, ToggleButton, ToggleButtonGroup,
} from "@heroui/react";
import { AlertTriangle, ArrowLeft, ArrowRight, Copy, Gauge, ListChecks, Target, Timer, X, Bell, Check, Heart, Pencil, Play, Plus, Settings, Trash2 } from "lucide-react";
import KeyButton from "./KeyButton";
import FilterTabs from "./FilterTabs";
import AsyncButton from "./AsyncButton";
import { Hint, InfoTip, PopoverCard } from "./InfoTip";
import Notice from "./Notice";
import { OVERLAY_TONES, OVERLAY_VARIANTS, overlayClass, resolveOverlayIcon, type OverlayTone } from "./tone";
import KeyLink from "./KeyLink";
import { ProBadge, ProGate } from "./ProBadge";
import { ProUpgradeLink } from "./ProLock";
import { SPONSOR_STRIP_VARIANTS, mountSponsorStrip, type SponsorStripVariant } from "@/lib/sponsorStrip";
import type { Sponsor } from "@/lib/sponsors";
import SponsorCarousel, { SPONSOR_CAROUSEL_VARIANTS } from "./SponsorCarousel";
import TextLink from "./TextLink";
import { KeyProgress } from "./Feedback";
import { variantLabel } from "./showcaseLabels";
import { MetricCard } from "@/components/analytics/MetricCard";
import { FAQ_VARIANTS, FaqList, FaqSection, HelpTrigger, type FaqEntry } from "./Faq";
import { FieldStatesDemo, FormCardDemo } from "./FormDemos";
import { CardHeadingDemo, FileKeyDemo, KeyProgressDemo, LoadingRowDemo, PageHeaderDemo, PassageAccordionDemo, PasswordFieldDemo, SelectFieldDemo, SelectFieldRichDemo, TextAreaDemo } from "./FieldDemos";
import { ModalConfirmDemo, ModalBackdropDemo, ModalBasicDemo, ModalPlacementDemo, ModalRequiredDemo, ModalScrollDemo, ModalSizeDemo, ModalToneDemo } from "./ModalDemos";
import "@/styles/account.css";

const FAQS: FaqEntry[] = [
    { question: "How is WPM calculated?", answer: "Words per minute counts every five correct characters as one word, divided by the time you typed." },
    { question: "Do I need an account?", answer: "No. Practice, lessons and results are saved locally in your browser." },
    { question: "What are star ratings?", answer: "Lessons award up to three stars based on your speed and accuracy." },
];

const SECTIONS = [
    ["buttons", "Buttons"], ["links", "Links"], ["cards", "Cards"], ["tooltips", "Tooltips"], ["popovers", "Popovers"], ["alerts", "Alerts"], ["modals", "Modals"], ["faq", "FAQ"], ["sponsors", "Sponsor carousel"], ["forms", "Forms"], ["heroui", "Other components"], ["layouts", "Page layouts"],
] as const;

const TONE_LABEL: Record<OverlayTone, string> = { neutral: "Neutral", accent: "Accent", success: "Success", warning: "Warning", danger: "Danger" };
const ALERT_COPY: Record<Exclude<OverlayTone, "neutral">, string> = { accent: "New: 60-second tests", success: "Result saved", warning: "Streak at risk", danger: "Sync failed" };

/** Notice with actions and a close button; "Show again" restores it. */
function DismissibleNotice() {
    const [open, setOpen] = useState(true);
    if (!open) return <KeyButton size="sm" variant="ghost" onPress={() => setOpen(true)}>Show the alert again</KeyButton>;
    return (
        <Notice tone="warning" title="Unsaved custom text" onClose={() => setOpen(false)}
            actions={<><KeyButton size="sm" variant="primary">Save</KeyButton><KeyButton size="sm" variant="ghost" onPress={() => setOpen(false)}>Discard</KeyButton></>}>
            Save it to reuse this passage later.
        </Notice>
    );
}

/** Demo stand-in for a network request: resolves (ok) or rejects after `ms`. */
const fakeRequest = (ok: boolean, ms = 1400) => new Promise<void>((resolve, reject) => setTimeout(() => (ok ? resolve() : reject(new Error("Network error"))), ms));

const SAMPLE_SPONSORS: Sponsor[] = [
    { name: "Keyboard Co.", url: "https://example.com/keyboards", description: "Mechanical keyboards built for fast typists", image: "/sponsors/demo/keyboard.svg" },
    { name: "Touch Typing Academy", url: "https://example.com/academy", description: "Structured courses from 30 to 100 WPM", image: "/sponsors/demo/course.svg" },
    { name: "Ergo Desk", url: "https://example.com/desk", description: "Wrist-friendly desks and chairs", image: "/sponsors/demo/desk.svg" },
];
/** Same sponsors without a product image (logo mark only). */
const SAMPLE_SPONSORS_PLAIN: Sponsor[] = SAMPLE_SPONSORS.map(({ image: _image, ...s }) => s);

/** Live demo of the footer strip (the real one is filled from /sponsor.json by SponsorStripRotator). */
function StripDemo({ interval, variant, cobrand }: { interval: number; variant?: SponsorStripVariant; cobrand?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => (ref.current ? mountSponsorStrip(ref.current, SAMPLE_SPONSORS, { slot: "components-demo", interval, variant, cobrand }) : undefined), [interval, variant, cobrand]);
    return <div className="fss" ref={ref} hidden />;
}

const TOKENS = ["--bg-color", "--alt-bg-color", "--main-color", "--text-color", "--sub-text-color", "--sub-alt-text-color", "--error-color", "--success-color"];

type SectionId = (typeof SECTIONS)[number][0];

const DEFAULT_SECTION: SectionId = SECTIONS[0][0];
const isSection = (id: string): id is SectionId => SECTIONS.some(([s]) => s === id);
/** The category shown in the content column; every other section renders `hidden`. */
const SelectionContext = createContext<SectionId>(DEFAULT_SECTION);

/** Sidebar listing the main categories; the selected one is the only section shown. */
function ShowcaseNav({ selected, onSelect }: { selected: SectionId; onSelect: (id: SectionId) => void }) {
    const navRef = useRef<HTMLElement>(null);

    // Keep the selected category visible in the mobile strip without moving the page.
    useEffect(() => {
        const nav = navRef.current, link = nav?.querySelector<HTMLElement>(`[data-target="${selected}"]`);
        if (!nav || !link || nav.scrollWidth <= nav.clientWidth + 1) return;
        const b = nav.getBoundingClientRect(), r = link.getBoundingClientRect();
        nav.scrollLeft += r.left - b.left - (b.width - r.width) / 2;
    }, [selected]);

    return (
        <nav className="cmp-nav" aria-label="Components" ref={navRef}>
            <p className="cmp-nav-title">Components</p>
            <ul>
                {SECTIONS.map(([id, label]) => (
                    <li key={id}>
                        <a href={`#${id}`} data-target={id} className="cmp-nav-group" aria-current={id === selected ? "page" : undefined}
                            onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onSelect(id); }}>{label}</a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

/** Previous / next category keys under the section. */
function Pager({ selected, onSelect }: { selected: SectionId; onSelect: (id: SectionId) => void }) {
    const index = SECTIONS.findIndex(([id]) => id === selected);
    const prev = SECTIONS[index - 1], next = SECTIONS[index + 1];
    return (
        <div className="cmp-pager">
            {prev ? <KeyButton size="sm" variant="ghost" onPress={() => onSelect(prev[0])}><ArrowLeft size={14} aria-hidden="true" /> {prev[1]}</KeyButton> : <span />}
            {next && <KeyButton size="sm" variant="ghost" onPress={() => onSelect(next[0])}>{next[1]} <ArrowRight size={14} aria-hidden="true" /></KeyButton>}
        </div>
    );
}

function Demo({ title, children, code, wide }: { title: string; children: React.ReactNode; code?: string; wide?: boolean }) {
    return (
        <div className={wide ? "cmp-demo cmp-demo--wide" : "cmp-demo"}>
            <h3>{title}</h3>
            {children}
            {code && <code className="cmp-code">{code}</code>}
        </div>
    );
}

function Section({ id, title, text, children }: { id: string; title: string; text: string; children: React.ReactNode }) {
    const selected = useContext(SelectionContext);
    return (
        <section id={id} className="cmp-section" aria-labelledby={`${id}-title`} hidden={selected !== id}>
            <header><h2 id={`${id}-title`}>{title}</h2><p className="cmp-sub">{text}</p></header>
            {children}
        </section>
    );
}

const Wire = ({ title, used, note, children }: { title: string; used: string; note: string; children: React.ReactNode }) => (
    <Card className="cmp-layout">
        <Card.Header>
            <Card.Title>{title}</Card.Title>
            <Card.Description>{note} Used by <code>{used}</code></Card.Description>
        </Card.Header>
        <Card.Content><div className="wf" aria-hidden="true">{children}</div></Card.Content>
    </Card>
);

export default function ComponentsShowcase() {
    const [active, setActive] = useState<Set<string>>(new Set(["a"]));
    const [ghostActive, setGhostActive] = useState<Set<string>>(new Set(["All"]));
    const [on, setOn] = useState(true);
    const [selected, setSelected] = useState<SectionId>(DEFAULT_SECTION);
    const contentRef = useRef<HTMLDivElement>(null);

    // After mount: restore the category from the URL hash (back/forward too).
    useEffect(() => {
        const sync = () => { const hash = decodeURIComponent(location.hash.slice(1)); setSelected(isSection(hash) ? hash : DEFAULT_SECTION); };
        sync();
        window.addEventListener("popstate", sync);
        return () => window.removeEventListener("popstate", sync);
    }, []);

    const select = (id: SectionId) => {
        setSelected(id);
        if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
        // Bring the content column back into view when it starts above the fold.
        if ((contentRef.current?.getBoundingClientRect().top ?? 0) < 0) contentRef.current?.scrollIntoView({ block: "start" });
    };

    return (
        <SelectionContext.Provider value={selected}>
        <div className="cmp-shell">
            <aside className="cmp-side"><ShowcaseNav selected={selected} onSelect={select} /></aside>
            <div className="cmp-content" ref={contentRef}>
            <section>
                <Chip size="sm" variant="soft">Design system</Chip>
                <h1>Components</h1>
                <p className="cmp-lede">A living reference for building NinjaType pages. Every component here is themed through the app's variables, so it follows whichever theme is selected. Excludes Web Stories, product comparisons and Hacker Typer.</p>
            </section>

            {/* Buttons */}
            <Section id="buttons" title="Buttons" text="Keyboard-styled keycaps. Always use KeyButton from components/ui instead of styling Button directly.">
                <div className="cmp-grid">
                    <Demo title="Primary" code={'<KeyButton variant="primary">Start typing</KeyButton>'}>
                        <div className="cmp-row">
                            <KeyButton variant="primary">Start typing</KeyButton>
                            <KeyButton variant="primary"><Play size={14} /> With icon</KeyButton>
                            <KeyButton variant="primary" isDisabled>Disabled</KeyButton>
                        </div>
                    </Demo>
                    <Demo title="Secondary (default)" code={'<KeyButton>Reset</KeyButton>'}>
                        <div className="cmp-row">
                            <KeyButton>Reset</KeyButton>
                            <KeyButton><Plus size={14} /> Add</KeyButton>
                            <KeyButton isDisabled>Disabled</KeyButton>
                        </div>
                    </Demo>
                    <Demo title="Active / selected" code={'<KeyButton isActive>Words</KeyButton>'}>
                        <div className="cmp-row">
                            <KeyButton isActive>Words</KeyButton>
                            <ToggleButtonGroup aria-label="Demo toggle" selectionMode="single" disallowEmptySelection selectedKeys={active}
                                onSelectionChange={keys => { const v = Array.from(keys)[0] as string | undefined; if (v) setActive(new Set([v])); }} className="key-group">
                                {["a", "b", "c"].map(k => <ToggleButton key={k} id={k} className="key-btn">{`Option ${k.toUpperCase()}`}</ToggleButton>)}
                            </ToggleButtonGroup>
                        </div>
                    </Demo>
                    <Demo title="Ghost" code={'<KeyButton variant="ghost">Skip</KeyButton>'}>
                        <div className="cmp-row">
                            <KeyButton variant="ghost">Skip</KeyButton>
                            <KeyButton variant="ghost">Cancel <ArrowRight size={14} /></KeyButton>
                        </div>
                    </Demo>
                    <Demo title="Status: success, warning, danger" code={'<KeyButton variant="success | warning | danger" isActive?>'}>
                        <div className="cmp-stack">
                            <div className="cmp-row">
                                <KeyButton variant="success"><Check size={14} /> Save</KeyButton>
                                <KeyButton variant="warning"><AlertTriangle size={14} /> Review</KeyButton>
                                <KeyButton variant="danger"><Trash2 size={14} /> Delete</KeyButton>
                            </div>
                            <div className="cmp-row">
                                <KeyButton variant="success" isActive><Check size={14} /> Passed</KeyButton>
                                <KeyButton variant="warning" isActive><AlertTriangle size={14} /> At risk</KeyButton>
                                <KeyButton variant="danger" isActive><X size={14} /> Failed</KeyButton>
                            </div>
                            <div className="cmp-row">
                                <KeyButton variant="success" isDisabled>Disabled</KeyButton>
                                <KeyButton variant="warning" isDisabled>Disabled</KeyButton>
                                <KeyButton variant="danger" isDisabled>Disabled</KeyButton>
                            </div>
                        </div>
                        <p className="cmp-note">Outlined by default, filled with isActive (e.g. a result state). Always keep a text label: colour alone never carries the status.</p>
                    </Demo>
                    <Demo wide title="Loading buttons (AsyncButton)" code={'<AsyncButton onAction={save} pendingLabel="Saving…" successMessage="Settings saved" errorMessage="Couldn\'t save. Try again.">Save</AsyncButton>'}>
                        <div className="cmp-row">
                            <AsyncButton variant="primary" icon={<Check size={14} aria-hidden="true" />} onAction={() => fakeRequest(true)} pendingLabel="Saving…" successMessage="Settings saved" errorMessage="Couldn't save. Try again.">Save settings</AsyncButton>
                            <AsyncButton onAction={() => fakeRequest(false)} pendingLabel="Syncing…" successMessage="History synced" errorMessage="Sync failed. Check your connection.">Sync history</AsyncButton>
                            <AsyncButton variant="danger" icon={<Trash2 size={14} aria-hidden="true" />} onAction={() => fakeRequest(true)} pendingLabel="Deleting…" successMessage="Result deleted" errorMessage="Couldn't delete it.">Delete result</AsyncButton>
                            <AsyncButton variant="ghost" isIconOnly aria-label="Copy share link" icon={<Copy size={16} aria-hidden="true" />} onAction={() => fakeRequest(true, 600)} successMessage="Link copied" errorMessage="Couldn't copy the link." />
                            <KeyButton isPending><Spinner size="sm" color="current" aria-hidden="true" /> Loading…</KeyButton>
                        </div>
                        <p className="cmp-note">Press a key: it shows a spinner and blocks repeat presses while pending, then tints green or red and pins a result tooltip for a few seconds. "Sync history" always fails in this demo. The result is also announced to screen readers.</p>
                    </Demo>
                    <Demo title="Ghost + active" code={'<KeyButton variant="ghost" tone?="success | warning | danger" isActive>Learn</KeyButton>'}>
                        <div className="cmp-stack">
                            <div className="cmp-row">
                                <KeyButton variant="ghost">Practice</KeyButton>
                                <KeyButton variant="ghost" isActive>Learn</KeyButton>
                                <KeyButton variant="ghost">Blog</KeyButton>
                                <KeyButton variant="ghost" isIconOnly isActive aria-label="Settings"><Settings size={18} /></KeyButton>
                            </div>
                            <div className="cmp-row">
                                <KeyButton variant="ghost" tone="success">Passed</KeyButton>
                                <KeyButton variant="ghost" tone="warning">At risk</KeyButton>
                                <KeyButton variant="ghost" tone="danger">Failed</KeyButton>
                            </div>
                            <div className="cmp-row">
                                <KeyButton variant="ghost" tone="success" isActive><Check size={14} /> Passed</KeyButton>
                                <KeyButton variant="ghost" tone="warning" isActive><AlertTriangle size={14} /> At risk</KeyButton>
                                <KeyButton variant="ghost" tone="danger" isActive><X size={14} /> Failed</KeyButton>
                            </div>
                            <div className="cmp-row">
                                <KeyButton variant="ghost" isActive isDisabled>Active, disabled</KeyButton>
                            </div>
                            <ToggleButtonGroup aria-label="Filter results" selectionMode="single" disallowEmptySelection selectedKeys={ghostActive}
                                onSelectionChange={keys => { const v = Array.from(keys)[0] as string | undefined; if (v) setGhostActive(new Set([v])); }} className="key-group">
                                {["All", "Passed", "Failed"].map(k => <ToggleButton key={k} id={k} className="key-btn key-btn--ghost">{k}</ToggleButton>)}
                            </ToggleButtonGroup>
                        </div>
                        <p className="cmp-note">The current item in navigation or a filter. It keeps its fill on hover; a tone fills it with that status colour.</p>
                    </Demo>
                    <Demo title="Link keycap (KeyLink)" code={'<KeyLink href="/learn/" variant="ghost" isActive>Learn</KeyLink>'}>
                        <div className="cmp-row">
                            <KeyLink href="/components/#buttons" variant="primary">Primary link</KeyLink>
                            <KeyLink href="/components/#buttons">Secondary link</KeyLink>
                            <KeyLink href="/components/#buttons" variant="ghost" isActive>Active link</KeyLink>
                        </div>
                        <p className="cmp-note">A real &lt;a&gt; for navigation. Use KeyButton for actions.</p>
                    </Demo>
                    <Demo title="Pro pill (ProBadge, ProGate)" code={'<ProGate><KeyLink href="/pro/">Sync history</KeyLink></ProGate>'}>
                        <div className="cmp-row">
                            <ProBadge />
                            <ProGate><KeyLink href="/components/#buttons">Sync history</KeyLink></ProGate>
                            <ProGate><KeyButton variant="primary">Custom themes</KeyButton></ProGate>
                        </div>
                        <p className="cmp-note">Pin the pill to any control that needs Pro, and hide it for Pro users with show=false.</p>
                    </Demo>
                    <Demo title="Upgrade key (ProUpgradeLink)" code={'<ProUpgradeLink feature="historyExport">Export history</ProUpgradeLink>'}>
                        <div className="cmp-row">
                            <ProUpgradeLink feature="advancedStats" />
                            <ProUpgradeLink feature="historyExport">Export history</ProUpgradeLink>
                        </div>
                    </Demo>
                    <Demo title="Icon only" code={'<KeyButton isIconOnly aria-label="Settings">…</KeyButton>'}>
                        <div className="cmp-row">
                            <KeyButton isIconOnly aria-label="Settings"><Settings size={18} /></KeyButton>
                            <KeyButton isIconOnly variant="primary" aria-label="Add"><Plus size={18} /></KeyButton>
                            <KeyButton isIconOnly variant="ghost" aria-label="Delete"><Trash2 size={18} /></KeyButton>
                            <KeyButton isIconOnly isActive aria-label="Favourite"><Heart size={18} /></KeyButton>
                        </div>
                    </Demo>
                    <Demo title="Sizes" code={'<KeyButton size="sm" | "md" | "lg">'}>
                        <div className="cmp-row">
                            <KeyButton size="sm">Small</KeyButton>
                            <KeyButton size="md">Medium</KeyButton>
                            <KeyButton size="lg">Large</KeyButton>
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Links */}
            <Section id="links" title="Links" text="Use TextLink (HeroUI Link) for every anchor in text, lists and the footer. Variants set the emphasis. Any link can carry the small ↗ marker (HeroUI Link.Icon) with showAnchorIcon; external links get it automatically and open in a new tab.">
                <div className="cmp-grid">
                    <Demo title="Accent (default)" code={'<TextLink href="/help/" showAnchorIcon>read the guide</TextLink>'}>
                        <p className="cmp-text">Inline in a sentence: <TextLink href="/help/" showAnchorIcon>read the guide</TextLink> to learn more.</p>
                        <p className="cmp-note">Bold, in the accent colour. External http(s) links get the ↗, target="_blank" and rel automatically.</p>
                    </Demo>
                    <Demo title="Muted" code={'<TextLink variant="muted" size="sm" href="/blog/" showAnchorIcon>Blog</TextLink>'}>
                        <TextLink variant="muted" size="sm" href="/blog/" showAnchorIcon>Blog</TextLink>
                        <p className="cmp-note">Quiet by default, accent on hover. Used for footer and list links.</p>
                    </Demo>
                    <Demo title="Text" code={'<TextLink variant="text" href="/learn/" showAnchorIcon>Touch typing lessons</TextLink>'}>
                        <TextLink variant="text" href="/learn/" showAnchorIcon>Touch typing lessons</TextLink>
                        <p className="cmp-note">Regular weight, full-contrast text with a dotted underline; accent and solid on hover.</p>
                    </Demo>
                    <Demo title="Underline" code={'<TextLink variant="underline" href="/terms-of-service/" showAnchorIcon>Terms</TextLink>'}>
                        <p className="cmp-text">Always underlined, for prose: see the <TextLink variant="underline" href="/terms-of-service/" showAnchorIcon>Terms of Service</TextLink>.</p>
                    </Demo>
                    <Demo title="With icon" code={'<TextLink icon={<ArrowRight size={14} />} href="/help/" showAnchorIcon>Help</TextLink>'}>
                        <TextLink href="/help/" icon={<ArrowRight size={14} />} showAnchorIcon>Help centre</TextLink>
                    </Demo>
                </div>
            </Section>

            {/* Cards */}
            <Section id="cards" title="Cards" text="HeroUI v3 Card with the compound API (Card.Header, Card.Title, Card.Description, Card.Content, Card.Footer). Surfaces follow the theme through --surface; pick a variant for depth instead of adding borders or shadows by hand.">
                <div className="cmp-grid">
                    <Demo wide title="Variants" code={'<Card variant="default | secondary | tertiary | transparent">'}>
                        <div className="cmp-card-variants">
                            {(["default", "secondary", "tertiary", "transparent"] as const).map(variant => (
                                <Card key={variant} variant={variant}>
                                    <Card.Header><Card.Title>{variantLabel(variant, "")}</Card.Title><Card.Description>variant="{variant}"</Card.Description></Card.Header>
                                </Card>
                            ))}
                        </div>
                        <p className="cmp-note">Default for page sections, secondary/tertiary for cards nested inside a card, transparent for grouping without a surface.</p>
                    </Demo>
                    <Demo title="Anatomy" code={'<Card> <Card.Header> <Card.Title/> <Card.Description/> </Card.Header> <Card.Content/> <Card.Footer/> </Card>'}>
                        <Card>
                            <Card.Header><Card.Title>Card title</Card.Title><Card.Description>Supporting description.</Card.Description></Card.Header>
                            <Card.Content><p className="cmp-text">Body content goes here.</p></Card.Content>
                            <Card.Footer>
                                <div className="cmp-row">
                                    <KeyButton size="sm" variant="primary"><Check size={14} aria-hidden="true" /> Confirm</KeyButton>
                                    <KeyButton size="sm">Cancel</KeyButton>
                                </div>
                            </Card.Footer>
                        </Card>
                    </Demo>
                    <Demo title="Card heading level (CardHeading)" code={'<CardHeading level={2}>Title</CardHeading>'}>
                        <CardHeadingDemo />
                    </Demo>
                    <Demo title="Status card" code={'<Card.Header> <Card.Title/> <Chip color="success" variant="soft"/> </Card.Header>'}>
                        <Card>
                            <Card.Header className="cmp-card-head">
                                <div><Card.Title>Home row</Card.Title><Card.Description>Lesson 3 · A S D F J K L ;</Card.Description></div>
                                <Chip size="sm" variant="soft" color="success">Practised today</Chip>
                            </Card.Header>
                            <Card.Content>
                                <KeyProgress label="Progress" value={72} tone="success" showLabel />
                            </Card.Content>
                            <Card.Footer><KeyLink size="sm" variant="primary" href="/components/#cards">Continue <ArrowRight size={14} aria-hidden="true" /></KeyLink></Card.Footer>
                        </Card>
                    </Demo>
                    <Demo title="Link card" code={'<a className="card-link" href="/learn/"><Card>…</Card></a>'}>
                        <a className="card-link" href="/components/#cards">
                            <Card>
                                <Card.Header className="cmp-card-head">
                                    <div><Card.Title>Touch typing lessons</Card.Title><Card.Description>Learn every key with guided finger drills.</Card.Description></div>
                                    <ArrowRight size={18} aria-hidden="true" className="card-link-arrow" />
                                </Card.Header>
                            </Card>
                        </a>
                        <p className="cmp-note">The whole card is one link; hover and focus outline it in the accent colour. Don't put other links or buttons inside.</p>
                    </Demo>
                    <Demo title="Empty state" code={'<Card><Card.Content className="card-empty">…</Card.Content></Card>'}>
                        <Card>
                            <Card.Content className="card-empty">
                                <Bell size={22} aria-hidden="true" />
                                <Card.Title>No results yet</Card.Title>
                                <Card.Description>Finish a typing test and your speed and accuracy show up here.</Card.Description>
                                <KeyLink size="sm" variant="primary" href="/components/#cards">Start typing</KeyLink>
                            </Card.Content>
                        </Card>
                    </Demo>
                    <Demo wide title="Metric cards (MetricCard)" code={'<MetricCard icon={<Gauge/>} label="Speed" value={82} unit="WPM" tone="primary | success | warning | error" chip={<Chip/>} />'}>
                        <div className="cmp-metrics">
                            <MetricCard icon={<Gauge size={14} />} label="Speed" value={82} unit="WPM" tone="primary" />
                            <MetricCard icon={<Target size={14} />} label="Accuracy" value="98%" tone="success" chip={<Chip size="sm" variant="soft" color="success">Clean</Chip>} />
                            <MetricCard icon={<Timer size={14} />} label="Consistency" value="71%" tone="warning" chip={<Chip size="sm" variant="soft" color="warning">Uneven</Chip>} />
                            <MetricCard icon={<X size={14} />} label="Errors" value={14} tone="error" chip={<Chip size="sm" variant="soft" color="danger">Weak</Chip>} />
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Tooltips */}
            <Section id="tooltips" title="Tooltips" text="Hint (HeroUI Tooltip) names icon-only controls and adds a shortcut. Keep it to a few words; it never carries essential information. variant sets the surface (primary, secondary, outline, ghost), tone sets the meaning, icon adds the tone's icon.">
                <div className="cmp-grid">
                    <Demo wide title="Variants × tones (static preview)" code={'<Hint text="Saved" variant="primary|secondary|outline|ghost" tone="neutral|accent|success|warning|danger" icon>'}>
                        <div className="cmp-ov-matrix">
                            {OVERLAY_VARIANTS.map(v => (
                                <div key={v} className="cmp-ov-matrix__row">
                                    <span className="cmp-ov-matrix__label">{v}</span>
                                    {OVERLAY_TONES.map(t => (
                                        <span key={t} className={overlayClass(v, t, "hint tooltip cmp-ov-static")}>
                                            {t !== "neutral" && <span className="ov__icon">{resolveOverlayIcon(true, t, 13)}</span>}
                                            <span>{TONE_LABEL[t]}</span>
                                        </span>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </Demo>
                    <Demo title="Variants (hover or focus)" code={'<Hint text="Settings" variant="primary"><KeyButton isIconOnly …/></Hint>'}>
                        <div className="cmp-row">
                            <Hint text="Settings" variant="primary" tone="accent"><KeyButton isIconOnly aria-label="Settings"><Settings size={18} /></KeyButton></Hint>
                            <Hint text="Notifications"><KeyButton isIconOnly aria-label="Notifications"><Bell size={18} /></KeyButton></Hint>
                            <Hint text="Edit" variant="outline" tone="accent"><KeyButton isIconOnly aria-label="Edit"><Pencil size={18} /></KeyButton></Hint>
                            <Hint text="Favourite" variant="ghost" tone="accent"><KeyButton isIconOnly variant="ghost" aria-label="Favourite"><Heart size={18} /></KeyButton></Hint>
                        </div>
                        <p className="cmp-note">Primary, secondary (default), outline, ghost.</p>
                    </Demo>
                    <Demo title="Status tones with icon" code={'<Hint text="Synced" tone="success" icon>…</Hint>'}>
                        <div className="cmp-row">
                            <Hint text="History synced" tone="success" icon><KeyButton isIconOnly variant="ghost" tone="success" aria-label="Sync status: synced"><Check size={18} /></KeyButton></Hint>
                            <Hint text="Not practised today" tone="warning" icon><KeyButton isIconOnly variant="ghost" tone="warning" aria-label="Streak at risk"><AlertTriangle size={18} /></KeyButton></Hint>
                            <Hint text="Delete permanently" tone="danger" variant="primary" icon><KeyButton isIconOnly variant="ghost" tone="danger" aria-label="Delete"><Trash2 size={18} /></KeyButton></Hint>
                        </div>
                    </Demo>
                    <Demo title="Shortcut & placement" code={'<Hint text="Restart" shortcut="Tab" placement="bottom">'}>
                        <div className="cmp-row">
                            <Hint text="Restart test" shortcut="Tab"><KeyButton><Play size={14} /> Restart</KeyButton></Hint>
                            <Hint text="Close" shortcut="Esc" placement="bottom"><KeyButton variant="ghost">Below</KeyButton></Hint>
                            <Hint text="No arrow" showArrow={false} placement="end"><KeyButton variant="ghost">End, no arrow</KeyButton></Hint>
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Popovers */}
            <Section id="popovers" title="Popovers" text="PopoverCard (HeroUI Popover) holds small, optional content anchored to a control: a heading, a short body and up to two actions. InfoTip is the inline-help version that opens a mini info alert. Both take the same variant, tone and icon props as Hint.">
                <div className="cmp-grid">
                    <Demo title="Variants" code={'<PopoverCard variant="primary|secondary|outline|ghost" trigger={<KeyButton>…</KeyButton>} title="…">'}>
                        <div className="cmp-row">
                            {OVERLAY_VARIANTS.map(v => (
                                <PopoverCard key={v} variant={v} tone={v === "secondary" ? "neutral" : "accent"} trigger={<KeyButton variant={v === "primary" ? "primary" : v === "ghost" ? "ghost" : "secondary"}>{variantLabel(v, "")}</KeyButton>} title="Quick settings">
                                    Popovers hold small, optional content anchored to a control.
                                </PopoverCard>
                            ))}
                        </div>
                    </Demo>
                    <Demo title="Tones with icon" code={'<PopoverCard tone="success" icon trigger={…} title="Synced">'}>
                        <div className="cmp-row">
                            <PopoverCard tone="accent" icon trigger={<KeyButton variant="ghost">Tip</KeyButton>} title="Try a 60s test">Longer tests give a steadier WPM reading.</PopoverCard>
                            <PopoverCard tone="success" icon trigger={<KeyButton variant="ghost" tone="success">Synced</KeyButton>} title="History synced">Your last 20 results are saved to your account.</PopoverCard>
                            <PopoverCard tone="warning" icon trigger={<KeyButton variant="ghost" tone="warning">Streak</KeyButton>} title="Streak at risk">Practise once today to keep your 6-day streak.</PopoverCard>
                            <PopoverCard tone="danger" icon trigger={<KeyButton variant="ghost" tone="danger">Sync error</KeyButton>} title="Couldn't sync">Check your connection; results stay on this device.</PopoverCard>
                        </div>
                    </Demo>
                    <Demo title="With actions" code={'<PopoverCard footer={<KeyButton size="sm" variant="primary">…</KeyButton>}>'}>
                        <PopoverCard tone="accent" icon={<Timer size={16} aria-hidden="true" />} title="Test length" trigger={<KeyButton><Timer size={14} /> 30s</KeyButton>}
                            footer={<><KeyButton size="sm" variant="primary">Use 60s</KeyButton><KeyButton size="sm" variant="ghost">Keep 30s</KeyButton></>}>
                            A longer test smooths out a slow start.
                        </PopoverCard>
                    </Demo>
                    <Demo title="Info tip → mini alert" code={'<InfoTip label="How star ratings work" tone="accent" href="/stars/">…</InfoTip>'}>
                        <div className="cmp-stack cmp-stack--tight cmp-stack--start">
                            <InfoTip label="How star ratings work" href="/stars/" hrefLabel="Read the full guide">
                                Each lesson awards one to three stars based on your speed and accuracy.
                            </InfoTip>
                            <InfoTip label="Why accuracy matters" tone="warning" variant="outline">
                                Below 95% accuracy, slow down: errors cost more time than they save.
                            </InfoTip>
                        </div>
                    </Demo>
                    <Demo title="Card info (icon-only ⓘ)" code={'<MetricCard label="Attempts" value={12} info="How many tests you finished…" />\n<CardInfo label="About the progress chart" title="Progress">…</CardInfo>'}>
                        <p className="cmp-note">Put one ⓘ on each stats card: what the number is and how to read it. The label is its accessible name.</p>
                        <MetricCard icon={<ListChecks size={16} />} label="Attempts" value={12} info="How many tests you finished in the selected period. More short, regular attempts beat a few long ones." />
                    </Demo>
                </div>
            </Section>

            {/* Alerts */}
            <Section id="alerts" title="Alerts" text="Notice (HeroUI Alert) is an inline message. Use secondary (tinted fill, tone border) by default, primary for the one message that must stand out, outline inside dense cards, ghost for quiet hints. Fills are translucent so every variant keeps contrast on any card surface.">
                <div className="cmp-grid">
                    {OVERLAY_VARIANTS.map(v => (
                        <Demo key={v} title={variantLabel(v)} code={`<Notice variant="${v}" tone="success" title="…">`}>
                            <div className="cmp-stack cmp-stack--tight">
                                {(["accent", "success", "warning", "danger"] as const).map(t => (
                                    <Notice key={t} variant={v} tone={t} title={ALERT_COPY[t]} />
                                ))}
                            </div>
                        </Demo>
                    ))}
                    <Demo title="Icons" code={'<Notice icon />  <Notice icon={<Timer />} />  <Notice icon={false} />'}>
                        <div className="cmp-stack cmp-stack--tight">
                            <Notice tone="accent" title="Default status icon">From HeroUI Alert.Indicator.</Notice>
                            <Notice tone="neutral" icon={<Timer size={16} aria-hidden="true" />} title="Custom icon">Any lucide icon, decorative only.</Notice>
                            <Notice tone="neutral" icon={false} title="No icon">For short neutral notes.</Notice>
                        </div>
                    </Demo>
                    <Demo title="Neutral tone" code={'<Notice tone="neutral" icon={false} title="…">'}>
                        <div className="cmp-stack">
                            <Notice tone="neutral" title="Your results stay on this device">Sign in to sync them across devices.</Notice>
                            <Notice tone="neutral" variant="outline" icon={false}>Short neutral note without an icon.</Notice>
                        </div>
                    </Demo>
                    <Demo title="Loading row (LoadingRow)" code={'<LoadingRow>Loading your training…</LoadingRow>'}>
                        <LoadingRowDemo />
                    </Demo>
                    <Demo title="Actions & dismiss" code={'<Notice actions={<KeyButton size="sm">…</KeyButton>} onClose={…}>'}>
                        <DismissibleNotice />
                    </Demo>
                    <Demo wide title="On card surfaces" code={'<Card variant="default|secondary|tertiary|transparent"><Notice …/></Card>'}>
                        <div className="cmp-ov-cards">
                            {(["default", "secondary", "tertiary", "transparent"] as const).map(cv => (
                                <Card key={cv} variant={cv} className="cmp-ov-card">
                                    <Card.Header><Card.Title>{variantLabel(cv, "")} card</Card.Title></Card.Header>
                                    <Card.Content className="cmp-stack cmp-stack--tight">
                                        <Notice tone="success" title="Saved" />
                                        <Notice tone="warning" variant="outline" title="At risk" />
                                        <Notice tone="accent" variant="ghost" title="Tip" />
                                        <Notice tone="danger" variant="primary" title="Failed" />
                                    </Card.Content>
                                </Card>
                            ))}
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Modals */}
            <Section id="modals" title="Modals" text="HeroUI v3 Modal with the compound API (Modal.Backdrop → Modal.Container → Modal.Dialog → Header/Body/Footer). Open it from a KeyButton with useOverlayState; keep it for focused tasks and confirmations, not for content that fits inline. The backdrop sets the variant, the container sets size, placement and scroll; tone colours the header icon.">
                <div className="cmp-grid">
                    <Demo wide title="Anatomy" code={'const state = useOverlayState();\n<KeyButton onPress={state.open}/>\n<Modal state={state}><Modal.Backdrop><Modal.Container><Modal.Dialog>\n  <Modal.CloseTrigger/> <Modal.Header><Modal.Icon/><Modal.Heading/></Modal.Header>\n  <Modal.Body/> <Modal.Footer><KeyButton onPress={state.close}/></Modal.Footer>\n</Modal.Dialog></Modal.Container></Modal.Backdrop></Modal>'}>
                        <ModalBasicDemo />
                    </Demo>
                    <Demo title="Backdrop variants" code={'<Modal.Backdrop variant="opaque (default) | blur | transparent">'}>
                        <ModalBackdropDemo />
                    </Demo>
                    <Demo title="Tones (header icon)" code={'<Modal.Icon className="modal-tone modal-tone--accent | success | warning | danger">'}>
                        <ModalToneDemo />
                    </Demo>
                    <Demo title="Sizes" code={'<Modal.Container size="xs | sm | md (default) | lg | full | cover">'}>
                        <ModalSizeDemo />
                    </Demo>
                    <Demo title="Placement" code={'<Modal.Container placement="auto (default) | top | center | bottom">'}>
                        <ModalPlacementDemo />
                    </Demo>
                    <Demo title="Long content" code={'<Modal.Container scroll="inside (default) | outside">'}>
                        <ModalScrollDemo />
                    </Demo>
                    <Demo title="Confirm dialog (ConfirmDialog)" code={'<ConfirmDialog isOpen onOpenChange title confirmLabel onConfirm tone="danger | primary">…</ConfirmDialog>'}>
                        <ModalConfirmDemo />
                    </Demo>
                    <Demo title="Non-dismissable" code={'<Modal.Backdrop isDismissable={false} isKeyboardDismissDisabled>'}>
                        <ModalRequiredDemo />
                    </Demo>
                </div>
            </Section>

            {/* FAQ */}
            <Section id="faq" title="FAQ" text="FaqList (HeroUI Accordion) takes the same variants as the rest of the kit: secondary (default card list), primary (open answer tinted in the accent), outline (one keycap row per question) and ghost (dividers only, for articles and modals). FaqSection adds the heading, an optional count, expand-all and an action. Every answer stays in the HTML, so FAQ schema still matches.">
                <div className="cmp-stack">
                    <Demo title="FaqSection (as on /help)" code={'<FaqSection title="…" faqs={faqs} numbered openFirst countLabel={n => `${n} questions`} toggleLabels={{ expand: "Expand all", collapse: "Collapse all" }} action={…} />'}>
                        <FaqSection title="Typing practice" description="Tests, settings, WPM, and saved results." faqs={FAQS} numbered openFirst
                            countLabel={n => `${n} questions`} toggleLabels={{ expand: "Expand all", collapse: "Collapse all" }}
                            action={<KeyLink size="sm" variant="primary" href="/components/#faq">Open app <ArrowRight size={14} aria-hidden="true" /></KeyLink>} />
                    </Demo>
                    <div className="cmp-grid">
                        {FAQ_VARIANTS.map(v => (
                            <Demo key={v} title={variantLabel(v)} code={`<FaqList variant="${v}" faqs={faqs} />`}>
                                <FaqList variant={v} faqs={FAQS} openFirst numbered={v === "outline"} />
                            </Demo>
                        ))}
                    </div>
                    <Demo title="Guide link per answer (guideHref)" code={'<FaqList faqs={[{ question, answer, guideHref: "/learn/" }]} guideLabel="Read the guide" />'}>
                        <FaqList variant="ghost" openFirst faqs={[{ ...FAQS[0], guideHref: "/learn/" }, FAQS[1]]} />
                    </Demo>
                    <Demo title="Compact accordion (PassageAccordion)" code={'<PassageAccordion title="View passage">…</PassageAccordion>'}>
                        <PassageAccordionDemo />
                    </Demo>
                    <Demo title="Help trigger" code={'<HelpTrigger title="Typing help" faqs={faqs} floating />'}>
                        <div className="cmp-row">
                            <HelpTrigger title="Typing help" faqs={FAQS} />
                            <span className="cmp-text">Opens the FAQ in a modal (ghost list, first answer open). Pass <code>floating</code> to pin it bottom-right on tool pages; it hides while typing.</span>
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Sponsor carousel */}
            <Section id="sponsors" title="Sponsor carousel" text="SponsorCarousel cycles sponsors as link cards (the Cards → Link card pattern: a HeroUI Card inside one card-link; [product image] label, title, description, ↗) with a crossfade and no controls. The product image comes from the optional sponsor.json image field (local 4:3, about 320×240); without it the logo or a keycap initial shows instead. Dots at the bottom right mark the active sponsor; the line along the bottom fills over the slot (30s) to show when the next one arrives. Hover, focus or touch pauses both; reduced motion drops the fade and the line. Rotation follows the wall clock, so every visitor sees the same sponsor at the same moment. Use it only in persistent slots (header, footer, results), never in the typing area.">
                <div className="cmp-grid">
                    {SPONSOR_CAROUSEL_VARIANTS.map(v => (
                        <Demo key={v} title={`${variantLabel(v)} · 6s demo`} code={`<SponsorCarousel variant="${v}" sponsors={sponsors} slot="header" client:visible />`}>
                            <SponsorCarousel variant={v} sponsors={SAMPLE_SPONSORS} slot="components-demo" interval={6000} />
                        </Demo>
                    ))}
                    <Demo title="Without product image (logo mark)" code={'<SponsorCarousel sponsors={sponsors} slot="results" />  // no image field'}>
                        <SponsorCarousel sponsors={SAMPLE_SPONSORS_PLAIN} slot="components-demo" />
                    </Demo>
                    <Demo title="One sponsor (no dots, no timer)" code={'<SponsorCarousel sponsors={[sponsor]} slot="results" />'}>
                        <SponsorCarousel sponsors={SAMPLE_SPONSORS.slice(0, 1)} slot="components-demo" />
                    </Demo>
                    <Demo wide title="Footer sponsor strip" code={'<div className="fss fss--primary" data-sponsor-strip="footer" hidden />  ·  mountSponsorStrip(host, sponsors, { variant: "primary" })'}>
                        <p className="cmp-text cmp-text--lead">The one-line footer version (from /sponsor.json): ⓘ ninjatype × Brand ↗, with a hover or focus card showing the sponsor and tagline. Variants as the carousel: add <code>fss--&lt;variant&gt;</code> to the host or pass <code>variant</code>. Drop the “ninjatype ×” co-brand with <code>data-cobrand="false"</code> on the host or <code>cobrand: false</code>. Demo rotates every 4s.</p>
                        <div className="cmp-stack cmp-strips">
                            {SPONSOR_STRIP_VARIANTS.map(v => (
                                <div key={v} className="cmp-strip-row">
                                    <span className="cmp-ov-matrix__label">{v}</span>
                                    <StripDemo interval={4000} variant={v} />
                                </div>
                            ))}
                            <div className="cmp-strip-row">
                                <span className="cmp-ov-matrix__label">no co-brand</span>
                                <StripDemo interval={4000} cobrand={false} />
                            </div>
                        </div>
                    </Demo>
                </div>
            </Section>

            <Section id="forms" title="Forms" text="Zod-validated forms on HeroUI Form/TextField/Checkbox. Define a z.object schema (shared rules in lib/formValidation.ts), drive it with useZodForm and render kit fields from components/ui/Form.tsx. Errors show inline under each field and in a summary after a failed submit; server errors (FormSubmitError) land on their fields.">
                <div className="cmp-grid">
                    <Demo title="Sign-up / sign-in card" code={'const form = useZodForm({ schema, initialValues, onSubmit }); <KitForm onSubmit={form.handleSubmit}> <FormErrorSummary errors={form.errors} …/> <FormTextField {...form.field("email")} label="Email"/> <FormSubmit isPending={form.isSubmitting}/>'}>
                        <FormCardDemo />
                    </Demo>
                    <Demo title="Field states" code={'<FormTextField label description error isDisabled multiline/> <FormCheckbox error>'}>
                        <FieldStatesDemo />
                    </Demo>
                    <Demo title="Select (SelectField)" code={'<SelectField label="Format" value onChange options={[["text", "Plain text"], …]} />'}>
                        <SelectFieldDemo />
                    </Demo>
                    <Demo title="Select with icons and badges" code={'<SelectField label="Test mode" value onChange options={[{ id: "time", label: "Time", icon: <Clock4 /> }, { id: "strict", label: "Strict", icon: <ShieldCheck />, end: <ProBadge />, textValue: "Strict (Pro)" }]} />'}>
                        <SelectFieldRichDemo />
                        <p className="cmp-note">Object options add a leading icon (shown in the list and the trigger) and a trailing badge such as the ★ PRO pill. Give <code>textValue</code> when the badge carries meaning. Used for the /history/ period and test-mode filters.</p>
                    </Demo>
                    <Demo title="Password (PasswordField)" code={'<PasswordField value onChange autoComplete="new-password" description="Use 10+ characters." />'}>
                        <PasswordFieldDemo />
                    </Demo>
                    <Demo title="Text area" code={'<TextField><Label/><TextArea rows={4}/></TextField>'}>
                        <TextAreaDemo />
                    </Demo>
                    <Demo title="File upload (FileKey)" code={'<FileKey accept={["application/json", ".json"]} onSelect={([file]) => …}>Upload a .json file</FileKey>'}>
                        <FileKeyDemo />
                    </Demo>
                    <Demo wide title="Validation rules" code={'const r = formRules(messages); z.object({ email: r.email, password: r.password(10), confirm: r.required }).refine(...r.passwordsMatch)'}>
                        <ul className="cmp-list">
                            <li>Validate on blur, then live once a field has an error, so messages clear as soon as they are fixed.</li>
                            <li>On submit, every field is checked, a danger summary lists the problems (each links to its field) and focus moves to the first invalid field.</li>
                            <li>Hints stay visible under the field while an error shows; errors carry an icon and text, never colour alone.</li>
                            <li>Throw <code>FormSubmitError(message, fieldErrors)</code> from <code>onSubmit</code> for server errors; anything else shows the fallback message.</li>
                            <li>The submit key shows a spinner and blocks repeat submits while pending; the form is <code>aria-busy</code>.</li>
                            <li>Pass translated <code>RuleMessages</code> to <code>formRules()</code> and labels as props on locale pages.</li>
                        </ul>
                    </Demo>
                </div>
            </Section>

            <Section id="heroui" title="Other components" text="HeroUI v3 components, already themed. Prefer these over custom markup.">
                <div className="cmp-grid">
                    <Demo wide title="Chips" code={'<Chip color="accent|success|warning|danger" variant="soft|primary">'}>
                        <div className="cmp-row">
                            <Chip size="sm" variant="soft" color="accent">Accent</Chip>
                            <Chip size="sm" variant="soft" color="success">Success</Chip>
                            <Chip size="sm" variant="soft" color="warning">Warning</Chip>
                            <Chip size="sm" variant="soft" color="danger">Danger</Chip>
                            <Chip size="sm" variant="primary" color="accent">Primary</Chip>
                            <Chip size="sm" variant="soft">Default</Chip>
                        </div>
                        <div className="cmp-row">
                            <Chip size="sm" color="success" variant="soft">Practised today</Chip>
                            <Chip size="sm" color="warning" variant="soft">Not practised yet</Chip>
                        </div>
                        <p className="cmp-note">Colour follows meaning (success, warning, danger, accent = current); always keep the text label. The navbar streak is green once you've practised today.</p>
                    </Demo>
                    <Demo title="Keyboard keys (Kbd)" code={'<Kbd><Kbd.Content>Space</Kbd.Content></Kbd>'}>
                        <div className="cmp-row">
                            <span>Press</span><Kbd><Kbd.Content>Tab</Kbd.Content></Kbd><span>then</span><Kbd><Kbd.Content>Enter</Kbd.Content></Kbd>
                        </div>
                    </Demo>
                    <Demo title="Tabs" code={'<Tabs><Tabs.ListContainer><Tabs.List><Tabs.Tab id>…<Tabs.Indicator/></Tabs.Tab></Tabs.List></Tabs.ListContainer><Tabs.Panel id/></Tabs>'}>
                        <Tabs defaultSelectedKey="one">
                            <Tabs.ListContainer>
                                <Tabs.List aria-label="Demo tabs">
                                    <Tabs.Tab id="one">Overview<Tabs.Indicator /></Tabs.Tab>
                                    <Tabs.Tab id="two">Details<Tabs.Indicator /></Tabs.Tab>
                                </Tabs.List>
                            </Tabs.ListContainer>
                            <Tabs.Panel id="one"><p className="cmp-note">Overview content.</p></Tabs.Panel>
                            <Tabs.Panel id="two"><p className="cmp-note">Details content.</p></Tabs.Panel>
                        </Tabs>
                    </Demo>
                    <Demo title="Filter tabs (FilterTabs)" code={'<FilterTabs aria-label="Period" items={[{ id, label }]} selectedKey={range} onSelectionChange={setRange} size="md | sm" variant="primary | secondary" fullWidth />'}>
                        <FilterTabsDemo />
                        <p className="cmp-note">HeroUI Tabs as a single-choice filter (period, test mode, chart metric) — no panels; the selection filters content elsewhere. The list scrolls sideways on narrow screens and keeps the selected tab in view. Use <code>sm</code> in card headers, <code>secondary</code> for a quieter underline inside a card.</p>
                    </Demo>
                    <Demo title="Progress tones (KeyProgress)" code={'<KeyProgress label="Accuracy" value={60} tone="accent | success | warning | danger" showLabel />'}>
                        <KeyProgressDemo />
                    </Demo>
                    <Demo title="Switch" code={'<Switch isSelected onChange><Switch.Control><Switch.Thumb/></Switch.Control><Switch.Content><Label/></Switch.Content></Switch>'}>
                        <Switch isSelected={on} onChange={setOn}>
                            <Switch.Control><Switch.Thumb /></Switch.Control>
                            <Switch.Content><Label>Sound effects</Label></Switch.Content>
                        </Switch>
                        <p className="cmp-note">Text inputs, selects and file keys live under Forms.</p>
                    </Demo>
                    <Demo title="Avatar, separator, skeleton" code={'<Avatar><Avatar.Fallback/></Avatar> <Separator/> <Skeleton className="h-4 w-3/4 rounded"/>'}>
                        <div className="cmp-stack">
                            <div className="cmp-row"><Avatar><Avatar.Fallback>NT</Avatar.Fallback></Avatar><span className="cmp-text">NinjaType</span></div>
                            <Separator />
                            <Skeleton className="h-4 w-3/4 rounded" /><Skeleton className="h-4 w-1/2 rounded" />
                        </div>
                    </Demo>
                    <Demo title="Theme tokens (read-only)" code="Use var(--token); never hard-code colors.">
                        <div className="cmp-tokens">
                            {TOKENS.map(t => <div className="cmp-token" key={t}><i style={{ background: `var(${t})` }} />{t}</div>)}
                        </div>
                        <div className="cmp-swatches">
                            <ColorSwatch color="#888" size="sm" /> <span className="cmp-text">ColorSwatch is used by the navbar theme picker.</span>
                        </div>
                    </Demo>
                </div>
            </Section>

            {/* Page layouts */}
            <Section id="layouts" title="Page layouts" text="Every page starts with a PageHeader, then one of four layouts. Content is centred at max 960px with 3rem between sections; headers and footers come from the shared Header/Footer.">
                <Demo wide title="Page header (PageHeader)" code={'<PageHeader eyebrow={…} title="Learn touch typing" lede="…" actions={<KeyLink variant="primary"/>} aside={…} size="lg | md" />'}>
                    <PageHeaderDemo />
                    <p className="cmp-note">Every page opens with PageHeader: one bold accent H1 (the /training/ and /multiplayer-typing-race/ style), an optional eyebrow, a quiet lede, actions and an aside that stacks on mobile. Use size="md" for compact in-app states. Don't hand-style page H1s.</p>
                </Demo>
                <div className="cmp-layouts">
                    <Wire title="Tool page" used="/, /learn/, /multiplayer-typing-race/" note="Full-width workspace; help is a floating HelpTrigger.">
                        <div>Header · primary nav</div><div className="fill">Workspace (typing area, toolbar)</div><div>Results / history</div><div>Footer</div>
                    </Wire>
                    <Wire title="Information page" used="/help/, /about/, /contact/" note="Title, lede, then bordered section cards.">
                        <div>Header</div><div className="hero">Eyebrow · H1 · lede</div>
                        <div className="cols c2"><div>Section card</div><div>Section card</div></div><div>FAQ</div><div>Footer</div>
                    </Wire>
                    <Wire title="Marketing page" used="/advertise/" note="Hero, stats row, two-up cards, full-width card, FAQ.">
                        <div>Header</div><div className="hero">Chip · H1 · lede</div>
                        <div className="cols c2"><div>Stat</div><div>Stat</div></div>
                        <div className="cols c2"><div>Card</div><div>Card</div></div><div>Wide card</div><div>FAQ</div><div>Footer</div>
                    </Wire>
                    <Wire title="Article page" used="/blog/*, /terms-of-service/, /privacy-policy/" note="Sidebar navigation plus a readable prose column.">
                        <div>Header</div>
                        <div className="side"><div>Sidebar nav</div><div className="fill">Prose (H1, body, related)</div></div>
                        <div>Footer</div>
                    </Wire>
                </div>
            </Section>
            <Pager selected={selected} onSelect={select} />
            </div>
        </div>
        </SelectionContext.Provider>
    );
}

function FilterTabsDemo() {
    const [range, setRange] = useState("7d");
    const [metric, setMetric] = useState("wpm");
    return (
        <div className="cmp-stack">
            <FilterTabs aria-label="Demo period" items={[{ id: "24h", label: "24h" }, { id: "7d", label: "7 days" }, { id: "30d", label: "30 days" }, { id: "all", label: "All time" }]} selectedKey={range} onSelectionChange={setRange} />
            <div className="cmp-row">
                <FilterTabs size="sm" aria-label="Demo metric" items={[{ id: "wpm", label: "Speed" }, { id: "accuracy", label: "Accuracy" }]} selectedKey={metric} onSelectionChange={setMetric} />
                <FilterTabs size="sm" variant="secondary" aria-label="Demo metric (secondary)" items={[{ id: "wpm", label: "Speed" }, { id: "accuracy", label: "Accuracy" }]} selectedKey={metric} onSelectionChange={setMetric} />
            </div>
        </div>
    );
}
