import type { ReactNode } from "react";
import "@/styles/ui.css";

export type PageHeaderSize = "lg" | "md";

type Props = {
    /** The page H1. Every indexable page renders exactly one. */
    title: ReactNode;
    /** Short line above the title: a `Chip`, an icon + text, or plain text. */
    eyebrow?: ReactNode;
    /** One or two sentences under the title (max ~620px wide). */
    lede?: ReactNode;
    /** Primary actions under the lede (KeyLink / KeyButton). */
    actions?: ReactNode;
    /** Side content (progress summary, status card); stacks under the text on mobile. */
    aside?: ReactNode;
    /** `lg` (default) for page titles; `md` for compact in-app states (e.g. inside a room). */
    size?: PageHeaderSize;
    /** id for the h1 (aria-labelledby targets). */
    titleId?: string;
    className?: string;
    /** Heading element; keep `h1` on pages (only demos use `h2`). */
    as?: "h1" | "h2";
};

/** Standard page title block: eyebrow, bold accent H1, quiet lede, actions, optional aside. */
export default function PageHeader({ title, eyebrow, lede, actions, aside, size = "lg", titleId, className = "", as: Heading = "h1" }: Props) {
    return (
        <header className={["page-head", `page-head--${size}`, aside ? "page-head--aside" : "", className].filter(Boolean).join(" ")}>
            <div className="page-head__text">
                {eyebrow && <div className="page-head__eyebrow">{eyebrow}</div>}
                <Heading id={titleId} className="page-head__title">{title}</Heading>
                {lede && <div className="page-head__lede">{lede}</div>}
                {actions && <div className="page-head__actions">{actions}</div>}
            </div>
            {aside && <div className="page-head__aside">{aside}</div>}
        </header>
    );
}
