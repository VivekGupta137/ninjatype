import type { ReactNode } from "react";
import { Alert, CloseButton } from "@heroui/react";
import { overlayClass, type OverlayIcon, type OverlayTone, type OverlayVariant } from "./tone";
import "@/styles/ui.css";

const STATUS: Record<OverlayTone, "default" | "accent" | "success" | "warning" | "danger"> = {
    neutral: "default", accent: "accent", success: "success", warning: "warning", danger: "danger",
};

export interface NoticeProps {
    /** Meaning: neutral, accent (recommended/info), success, warning, danger. */
    tone?: OverlayTone;
    /** Surface strength: primary (filled), secondary (default card), outline, ghost (tint only). */
    variant?: OverlayVariant;
    title?: ReactNode;
    children?: ReactNode;
    /** `true` (default) = HeroUI's status icon, a node = custom icon, `false` = no icon. */
    icon?: OverlayIcon;
    /** Buttons or links shown under the message (e.g. a `KeyButton size="sm"`). */
    actions?: ReactNode;
    /** Shows a close button (HeroUI CloseButton) when set. */
    onClose?: () => void;
    closeLabel?: string;
    /** `alert` for errors the user must hear now; `status` (default) for passive messages. */
    role?: "alert" | "status";
    className?: string;
}

/** Inline message built on HeroUI Alert, styled with the shared overlay variants/tones. */
export default function Notice({ tone = "accent", variant = "secondary", title, children, icon = true, actions, onClose, closeLabel = "Dismiss", role = "status", className = "" }: NoticeProps) {
    return (
        <Alert status={STATUS[tone]} className={overlayClass(variant, tone, `notice ${className}`)} role={role}>
            {icon !== false && <Alert.Indicator>{icon === true ? undefined : icon}</Alert.Indicator>}
            <Alert.Content>
                {title && <Alert.Title>{title}</Alert.Title>}
                {children && <Alert.Description>{children}</Alert.Description>}
                {actions && <div className="notice__actions">{actions}</div>}
            </Alert.Content>
            {onClose && <CloseButton className="notice__close" aria-label={closeLabel} onPress={onClose} />}
        </Alert>
    );
}
