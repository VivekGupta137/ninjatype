import type { ComponentPropsWithRef } from "react";
import { buttonVariants } from "@heroui/react";
import { keyButtonClasses, type KeyButtonTone, type KeyButtonVariant } from "./KeyButton";
import "@/styles/ui.css";

type Props = ComponentPropsWithRef<"a"> & {
    variant?: KeyButtonVariant;
    tone?: KeyButtonTone;
    isActive?: boolean;
    isIconOnly?: boolean;
    size?: "sm" | "md" | "lg";
};

/** A real link (`<a>`) that looks like a KeyButton. Use for navigation; use KeyButton for actions. */
export default function KeyLink({ variant = "secondary", tone, isActive, isIconOnly, size = "md", className = "", ...props }: Props) {
    const cls = `${buttonVariants({ variant: "outline", size, isIconOnly })} ${keyButtonClasses({ variant, tone, isActive, isIconOnly, className })}`;
    return <a className={cls} {...props} />;
}
