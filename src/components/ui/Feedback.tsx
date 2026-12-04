import type { ReactNode } from "react";
import { Card, Label, ProgressBar, Spinner } from "@heroui/react";
import "@/styles/ui.css";

/** Inline loading line: spinner + text, announced politely. Use for panels that load data (`role="status"`). */
export function LoadingRow({ children = "Loading…", size = "sm", className = "" }: { children?: ReactNode; size?: "sm" | "md" | "lg"; className?: string }) {
    return <p className={`loading-row ${className}`.trim()} role="status" aria-live="polite"><Spinner size={size} aria-hidden="true" /> {children}</p>;
}

export type ProgressTone = "accent" | "success" | "warning" | "danger";
export const PROGRESS_TONES: readonly ProgressTone[] = ["accent", "success", "warning", "danger"];

export interface KeyProgressProps {
    /** Accessible name (also the visible label when `showLabel`). */
    label: string;
    value: number;
    maxValue?: number;
    /** Meaning of the fill: accent (default), success (done / good), warning (at risk), danger (failing). */
    tone?: ProgressTone;
    size?: "sm" | "md" | "lg";
    /** Show the label and the percentage above the bar. */
    showLabel?: boolean;
    /** Spoken value, e.g. "62% of the passage typed correctly". */
    valueText?: string;
    className?: string;
}

/** HeroUI ProgressBar with a `tone`. Always give it a `label`; status is never colour-only, so pair a done/at-risk tone with text nearby. */
export function KeyProgress({ label, value, maxValue = 100, tone = "accent", size = "md", showLabel, valueText, className = "" }: KeyProgressProps) {
    return (
        <ProgressBar aria-label={label} aria-valuetext={valueText} value={value} maxValue={maxValue} color={tone} size={size} className={`key-progress ${className}`.trim()}>
            {showLabel && <><Label>{label}</Label><ProgressBar.Output /></>}
            <ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track>
        </ProgressBar>
    );
}

/** Card heading that renders as `<h2>` (or another level) so page outlines stay correct. HeroUI's `Card.Title` is an `<h3>`. */
export function CardHeading({ level = 2, className, children }: { level?: 2 | 3 | 4; className?: string; children: ReactNode }) {
    const Tag = `h${level}` as "h2" | "h3" | "h4";
    return <Card.Title className={className} render={props => <Tag {...(props as object)} />}>{children}</Card.Title>;
}
