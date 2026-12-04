import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { Spinner, Tooltip } from "@heroui/react";
import { Check, X } from "lucide-react";
import KeyButton from "./KeyButton";
import "@/styles/ui.css";

export type AsyncStatus = "idle" | "pending" | "success" | "error";

type Props = Omit<ComponentProps<typeof KeyButton>, "onPress" | "isPending" | "children"> & {
    /** The operation. Resolve for success, throw / reject for failure. */
    onAction: () => Promise<unknown>;
    /** Label; omit for icon-only keys (then pass `aria-label`). */
    children?: ReactNode;
    /** Label while the operation runs (defaults to the normal label, so the key doesn't change width). */
    pendingLabel?: ReactNode;
    /** Tooltip text after success. */
    successMessage: string;
    /** Tooltip text after failure; a function receives the thrown error. */
    errorMessage: string | ((error: unknown) => string);
    /** How long the result tooltip stays, in ms. */
    resultDuration?: number;
    /** Leading icon while idle; replaced by the spinner / result icon. */
    icon?: ReactNode;
};

/**
 * KeyButton for async actions: shows a spinner while pending (the press is blocked and the state announced),
 * then a success or error tooltip pinned to the key. The result is also announced through a polite live region,
 * because tooltips are not read by screen readers.
 */
export default function AsyncButton({ onAction, children, pendingLabel, successMessage, errorMessage, resultDuration = 2600, icon, isIconOnly, className = "", ...props }: Props) {
    const [status, setStatus] = useState<AsyncStatus>("idle");
    const [message, setMessage] = useState("");
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const mounted = useRef(true);
    useEffect(() => () => { mounted.current = false; clearTimeout(timer.current); }, []);

    const run = async () => {
        clearTimeout(timer.current);
        setStatus("pending");
        setMessage("");
        let next: AsyncStatus = "success", text = successMessage;
        try { await onAction(); }
        catch (error) { next = "error"; text = typeof errorMessage === "function" ? errorMessage(error) : errorMessage; }
        if (!mounted.current) return;
        setStatus(next);
        setMessage(text);
        timer.current = setTimeout(() => setStatus("idle"), resultDuration);
    };

    const showResult = status === "success" || status === "error";
    const lead = status === "pending" ? <Spinner size="sm" color="current" aria-hidden="true" />
        : status === "success" ? <Check size={14} aria-hidden="true" />
        : status === "error" ? <X size={14} aria-hidden="true" />
        : icon;

    return (
        <>
            {/* Controlled: opens only for the result, ignoring hover/focus requests. */}
            <Tooltip isOpen={showResult} onOpenChange={() => {}}>
                <Tooltip.Trigger>
                    <KeyButton {...props} isIconOnly={isIconOnly} isPending={status === "pending"} onPress={run}
                        data-status={status === "idle" ? undefined : status} className={`async-btn ${typeof className === "string" ? className : ""}`.trim()}>
                        {isIconOnly ? lead : <>{lead}{status === "pending" && pendingLabel ? pendingLabel : children}</>}
                    </KeyButton>
                </Tooltip.Trigger>
                <Tooltip.Content className={`async-tip async-tip--${status === "error" ? "error" : "success"}`} placement="top">
                    {status === "error" ? <X size={13} aria-hidden="true" /> : <Check size={13} aria-hidden="true" />}
                    {message}
                </Tooltip.Content>
            </Tooltip>
            <span className="sr-only" role="status" aria-live="polite">{showResult ? message : ""}</span>
        </>
    );
}
