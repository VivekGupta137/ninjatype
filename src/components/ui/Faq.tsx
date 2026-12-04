import { useState, type ReactNode } from "react";
import { Accordion, Chip, Modal, useOverlayState } from "@heroui/react";
import type { Key } from "react-aria-components";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, CircleQuestionMark } from "lucide-react";
import KeyButton from "./KeyButton";
import { Hint } from "./InfoTip";
import TextLink from "./TextLink";
import "@/styles/ui.css";

export interface FaqEntry { question: string; answer: string; /** Optional "Read the guide" link shown under the answer. */ guideHref?: string; }

/**
 * Same vocabulary as KeyButton/Notice:
 * secondary = filled card list (default) · primary = card list with the open answer highlighted in the accent
 * outline = separate bordered keycap rows · ghost = dividers only (articles, modals)
 */
export type FaqVariant = "primary" | "secondary" | "outline" | "ghost";
export const FAQ_VARIANTS: readonly FaqVariant[] = ["primary", "secondary", "outline", "ghost"];

interface FaqListProps {
    faqs: FaqEntry[];
    variant?: FaqVariant;
    /** Prefix each question with a small keycap number (01, 02 …). */
    numbered?: boolean;
    /** Open the first answer on load. Every answer is still in the HTML (FAQ schema must match it). */
    openFirst?: boolean;
    /** Controlled expansion (used by FaqSection's expand-all toggle). */
    expandedKeys?: Set<Key>;
    onExpandedChange?: (keys: Set<Key>) => void;
    /** Link text for entries with `guideHref` (pass the locale string). */
    guideLabel?: string;
}

/** FAQ accordion (HeroUI Accordion). Several answers can be open at once. */
export function FaqList({ faqs, variant = "secondary", numbered, openFirst, expandedKeys, onExpandedChange, guideLabel = "Read the guide" }: FaqListProps) {
    const controlled = expandedKeys ? { expandedKeys, onExpandedChange } : { defaultExpandedKeys: openFirst && faqs.length ? ["0"] : [] };
    return (
        <Accordion variant={variant === "primary" || variant === "secondary" ? "surface" : "default"} hideSeparator={variant === "outline"} allowsMultipleExpanded className={`faq-list faq-list--${variant}`} {...controlled}>
            {faqs.map(({ question, answer, guideHref }, i) => (
                <Accordion.Item key={question} id={String(i)}>
                    <Accordion.Heading>
                        <Accordion.Trigger>
                            {numbered && <span className="faq-list__num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>}
                            <span className="faq-list__q">{question}</span>
                            <Accordion.Indicator><ChevronDown /></Accordion.Indicator>
                        </Accordion.Trigger>
                    </Accordion.Heading>
                    <Accordion.Panel><Accordion.Body>{answer}{guideHref && <p className="faq-list__guide"><TextLink size="sm" href={guideHref} aria-label={`${guideLabel}: ${question}`} showAnchorIcon>{guideLabel}</TextLink></p>}</Accordion.Body></Accordion.Panel>
                </Accordion.Item>
            ))}
        </Accordion>
    );
}

interface FaqSectionProps extends Omit<FaqListProps, "expandedKeys" | "onExpandedChange"> {
    title: string;
    description?: string;
    action?: ReactNode;
    /** Count chip next to the title, e.g. `(n) => \`${n} questions\``. Pass a locale string; omitted = no chip. */
    countLabel?: (count: number) => string;
    /** Expand-all / collapse-all key. Pass locale labels; omitted = no toggle. */
    toggleLabels?: { expand: string; collapse: string };
}

/** Bordered FAQ block, as used on /help (heading, short description, optional count, toggle, action, accordion). */
export function FaqSection({ title, description, faqs, action, countLabel, toggleLabels, ...list }: FaqSectionProps) {
    const [expanded, setExpanded] = useState<Set<Key>>(() => new Set(list.openFirst && faqs.length ? ["0"] : []));
    const allOpen = faqs.length > 0 && expanded.size === faqs.length;
    return (
        <section className="faq-block">
            <div className="faq-block-head">
                <div>
                    <h3>{title}{countLabel && <Chip size="sm" variant="soft" className="faq-block-count">{countLabel(faqs.length)}</Chip>}</h3>
                    {description && <p>{description}</p>}
                </div>
                {(toggleLabels || action) && (
                    <div className="faq-block-actions">
                        {toggleLabels && (
                            <KeyButton size="sm" variant="ghost" aria-expanded={allOpen}
                                onPress={() => setExpanded(allOpen ? new Set() : new Set(faqs.map((_, i) => String(i))))}>
                                {allOpen ? <ChevronsDownUp size={14} aria-hidden="true" /> : <ChevronsUpDown size={14} aria-hidden="true" />}
                                {allOpen ? toggleLabels.collapse : toggleLabels.expand}
                            </KeyButton>
                        )}
                        {action}
                    </div>
                )}
            </div>
            <FaqList faqs={faqs} {...list} expandedKeys={expanded} onExpandedChange={setExpanded} />
        </section>
    );
}

/** Round "?" key that opens the FAQ in a modal (the practice-help-trigger pattern). `floating` pins it bottom-right. */
export function HelpTrigger({ title = "Help", faqs, floating }: { title?: string; faqs: FaqEntry[]; floating?: boolean }) {
    const state = useOverlayState();
    return (
        <>
            <Hint text={title} placement={floating ? "start" : "top"}>
                <KeyButton isIconOnly variant="ghost" className={floating ? "help-trigger--floating" : ""} aria-label={`${title} and frequently asked questions`} onPress={state.open}>
                    <CircleQuestionMark size={22} aria-hidden="true" />
                </KeyButton>
            </Hint>
            <Modal state={state}>
                <Modal.Backdrop>
                    <Modal.Container scroll="inside">
                        <Modal.Dialog>
                            <Modal.CloseTrigger />
                            <Modal.Header>
                                <Modal.Icon><CircleQuestionMark /></Modal.Icon>
                                <Modal.Heading>{title}</Modal.Heading>
                            </Modal.Header>
                            <Modal.Body><FaqList faqs={faqs} variant="ghost" openFirst /></Modal.Body>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </>
    );
}

/** Collapsed list of links (e.g. related guides), using the same accordion as FAQs. */
export function LinkAccordion({ title, links }: { title: string; links: { href: string; label: string }[] }) {
    return (
        <Accordion variant="surface" className="faq-list faq-list--secondary">
            <Accordion.Item>
                <Accordion.Heading>
                    <Accordion.Trigger><span className="faq-list__q">{title} ({links.length})</span><Accordion.Indicator><ChevronDown /></Accordion.Indicator></Accordion.Trigger>
                </Accordion.Heading>
                <Accordion.Panel>
                    <Accordion.Body>
                        <ul className="link-accordion-list">{links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul>
                    </Accordion.Body>
                </Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    );
}
