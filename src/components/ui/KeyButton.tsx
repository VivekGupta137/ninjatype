import type { ComponentProps } from "react";
import { Button } from "@heroui/react";
import "@/styles/ui.css";

export type KeyButtonVariant = "primary" | "secondary" | "ghost" | "success" | "warning" | "danger";
/** Status colour for ghost keys (text, hover and active fill). Solid status keys use the variant instead. */
export type KeyButtonTone = "success" | "warning" | "danger";

/** Class list shared by KeyButton and KeyLink. */
export function keyButtonClasses({ variant, tone, isActive, isIconOnly, className }: { variant: KeyButtonVariant; tone?: KeyButtonTone; isActive?: boolean; isIconOnly?: boolean; className?: string }) {
    return ["key-btn", `key-btn--${variant}`, tone && `key-tone--${tone}`, isActive && "key-btn--active", isIconOnly && "key-btn--icon", className].filter(Boolean).join(" ");
}

type Props = Omit<ComponentProps<typeof Button>, "variant"> & {
    /** primary = accent keycap, secondary = neutral keycap (default), ghost = chrome-less,
     *  success = done / save, warning = needs attention, danger = failed / destructive. */
    variant?: KeyButtonVariant;
    /** Status colour for a ghost key, e.g. `variant="ghost" tone="success"`. */
    tone?: KeyButtonTone;
    /** Marks the current / selected keycap (filled). */
    isActive?: boolean;
};

/** Keyboard-styled button, matching the typing keyboard's keys. Use `isIconOnly` for a square icon key. */
export default function KeyButton({ variant = "secondary", tone, isActive, isIconOnly, className = "", ...props }: Props) {
    const cls = keyButtonClasses({ variant, tone, isActive, isIconOnly, className: typeof className === "string" ? className : "" });
    return <Button variant="outline" isIconOnly={isIconOnly} aria-pressed={isActive} className={cls} {...props} />;
}
