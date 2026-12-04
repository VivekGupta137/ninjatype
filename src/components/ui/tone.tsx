import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, Sparkles, TriangleAlert } from "lucide-react";

/**
 * Shared look for overlays and messages (Hint tooltips, PopoverCard, InfoTip, Notice alerts).
 * variant = how strong the surface is, tone = what it means (see AGENTS.md §1.3 chip semantics).
 */
export type OverlayVariant = "primary" | "secondary" | "outline" | "ghost";
export type OverlayTone = "neutral" | "accent" | "success" | "warning" | "danger";

/** `icon` prop: `true` = the tone's default icon, a node = custom icon, `false`/omitted = none. */
export type OverlayIcon = ReactNode | boolean;

export const OVERLAY_VARIANTS: readonly OverlayVariant[] = ["primary", "secondary", "outline", "ghost"];
export const OVERLAY_TONES: readonly OverlayTone[] = ["neutral", "accent", "success", "warning", "danger"];

/** Class list for the shared `ov` styles in ui.css. */
export function overlayClass(variant: OverlayVariant = "secondary", tone: OverlayTone = "neutral", extra = ""): string {
    return ["ov", `ov--${variant}`, `ov--tone-${tone}`, extra].filter(Boolean).join(" ");
}

const TONE_ICON: Record<OverlayTone, typeof Info> = {
    neutral: Info, accent: Sparkles, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert,
};

/** Resolves an `icon` prop to a decorative icon element (or null). */
export function resolveOverlayIcon(icon: OverlayIcon | undefined, tone: OverlayTone, size = 14): ReactNode {
    if (!icon) return null;
    if (icon === true) {
        const Icon = TONE_ICON[tone];
        return <Icon size={size} aria-hidden="true" />;
    }
    return icon;
}
