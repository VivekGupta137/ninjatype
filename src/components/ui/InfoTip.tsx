import type { ReactNode } from "react";
import { Alert, Popover, Tooltip } from "@heroui/react";
import { Info } from "lucide-react";
import { overlayClass, resolveOverlayIcon, type OverlayIcon, type OverlayTone, type OverlayVariant } from "./tone";
import "@/styles/ui.css";

type Placement = "top" | "bottom" | "start" | "end" | "top start" | "top end" | "bottom start" | "bottom end";

const ALERT_STATUS = { neutral: "default", accent: "accent", success: "success", warning: "warning", danger: "danger" } as const;

interface InfoTipProps {
    /** Trigger text, e.g. "How star ratings work". */
    label: string;
    /** Short alert heading; defaults to the label. */
    title?: string;
    children: ReactNode;
    href?: string;
    hrefLabel?: string;
    tone?: OverlayTone;
    variant?: OverlayVariant;
    /** Round ⓘ key only (card corners, metric labels); `label` becomes its accessible name, e.g. "About average speed". */
    iconOnly?: boolean;
    placement?: Placement;
}

/** Inline help link that opens a mini info alert in a popover. */
export function InfoTip({ label, title, children, href, hrefLabel = "Learn more →", tone = "accent", variant = "secondary", iconOnly = false, placement = "bottom start" }: InfoTipProps) {
    return (
        <Popover>
            <Popover.Trigger<"button"> render={props => <button {...props} type="button" aria-label={iconOnly ? label : undefined} />} className={iconOnly ? "info-tip-trigger info-tip-trigger--icon" : "info-tip-trigger"}>
                <Info size={iconOnly ? 15 : 14} aria-hidden="true" />{!iconOnly && label}
            </Popover.Trigger>
            <Popover.Content className={overlayClass(variant, tone, "info-tip-popover")} placement={placement} offset={10}>
                <Popover.Arrow />
                <Popover.Dialog aria-label={title ?? label}>
                    <Alert status={ALERT_STATUS[tone]}>
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Title>{title ?? label}</Alert.Title>
                            <Alert.Description>{children}</Alert.Description>
                            {href && <a className="info-tip-link" href={href}>{hrefLabel}</a>}
                        </Alert.Content>
                    </Alert>
                </Popover.Dialog>
            </Popover.Content>
        </Popover>
    );
}

interface HintProps {
    text: string;
    children: ReactNode;
    /** Surface strength: secondary (default), primary (filled), outline, ghost. */
    variant?: OverlayVariant;
    tone?: OverlayTone;
    /** `true` = the tone's icon, or pass an icon. Decorative only: the text must stand alone. */
    icon?: OverlayIcon;
    /** Keyboard shortcut shown after the text, e.g. "Esc". */
    shortcut?: string;
    placement?: Placement;
    showArrow?: boolean;
    delay?: number;
}

/** Wraps any focusable element with a short tooltip (HeroUI Tooltip). */
export function Hint({ text, children, variant = "secondary", tone = "neutral", icon, shortcut, placement = "top", showArrow = true, delay = 200 }: HintProps) {
    const iconEl = resolveOverlayIcon(icon, tone, 13);
    return (
        <Tooltip delay={delay} closeDelay={0}>
            <Tooltip.Trigger>{children}</Tooltip.Trigger>
            <Tooltip.Content className={overlayClass(variant, tone, "hint")} placement={placement} showArrow={showArrow}>
                {showArrow && <Tooltip.Arrow />}
                {iconEl && <span className="ov__icon">{iconEl}</span>}
                <span>{text}</span>
                {shortcut && <kbd className="hint__kbd">{shortcut}</kbd>}
            </Tooltip.Content>
        </Tooltip>
    );
}

interface PopoverCardProps {
    /** A pressable trigger, normally a `KeyButton`. */
    trigger: ReactNode;
    title: ReactNode;
    children: ReactNode;
    /** Actions row at the bottom (KeyButton/KeyLink, size="sm"). */
    footer?: ReactNode;
    variant?: OverlayVariant;
    tone?: OverlayTone;
    /** `true` = the tone's icon next to the title, or pass an icon. */
    icon?: OverlayIcon;
    placement?: Placement;
    showArrow?: boolean;
    /** Accessible name when the title is not plain text. */
    "aria-label"?: string;
}

/** Small anchored panel (HeroUI Popover) with a heading, body and optional actions. */
export function PopoverCard({ trigger, title, children, footer, variant = "secondary", tone = "neutral", icon, placement = "bottom start", showArrow = true, ...rest }: PopoverCardProps) {
    const iconEl = resolveOverlayIcon(icon, tone, 16);
    return (
        <Popover>
            {trigger}
            <Popover.Content className={overlayClass(variant, tone, "popover-card")} placement={placement} offset={showArrow ? 10 : 6}>
                {showArrow && <Popover.Arrow />}
                <Popover.Dialog aria-label={rest["aria-label"] ?? (typeof title === "string" ? title : undefined)}>
                    <Popover.Heading className="popover-card__heading">
                        {iconEl && <span className="ov__icon">{iconEl}</span>}{title}
                    </Popover.Heading>
                    <div className="popover-card__body">{children}</div>
                    {footer && <div className="popover-card__footer">{footer}</div>}
                </Popover.Dialog>
            </Popover.Content>
        </Popover>
    );
}
