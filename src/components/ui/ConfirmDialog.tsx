import type { ReactNode } from "react";
import { Modal } from "@heroui/react";
import { TriangleAlert } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import "@/styles/ui.css";

type Props = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    children: ReactNode;
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
    /** `danger` (default) for destructive actions, `primary` otherwise. */
    tone?: "danger" | "primary";
    icon?: ReactNode;
};

/** Confirmation modal replacing `window.confirm` (the Modal pattern from /components/#modals). Closes itself, then calls `onConfirm`. */
export default function ConfirmDialog({ isOpen, onOpenChange, title, children, confirmLabel, cancelLabel = "Cancel", onConfirm, tone = "danger", icon }: Props) {
    return (
        <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
            <Modal.Backdrop>
                <Modal.Container size="xs">
                    <Modal.Dialog>
                        <Modal.CloseTrigger aria-label="Close" />
                        <Modal.Header>
                            <Modal.Icon className={`modal-tone modal-tone--${tone === "danger" ? "danger" : "accent"}`}>{icon ?? <TriangleAlert size={20} aria-hidden="true" />}</Modal.Icon>
                            <Modal.Heading>{title}</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body><p>{children}</p></Modal.Body>
                        <Modal.Footer>
                            <KeyButton size="sm" variant="ghost" onPress={() => onOpenChange(false)}>{cancelLabel}</KeyButton>
                            <KeyButton size="sm" variant={tone} onPress={() => { onOpenChange(false); onConfirm(); }}>{confirmLabel}</KeyButton>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}
