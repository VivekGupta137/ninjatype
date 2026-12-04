import { useState, type ReactNode } from "react";
import { variantLabel } from "./showcaseLabels";
import ConfirmDialog from "./ConfirmDialog";
import { Modal, useOverlayState } from "@heroui/react";
import { AlertTriangle, Check, Info, Keyboard, Trash2 } from "lucide-react";
import KeyButton, { type KeyButtonTone, type KeyButtonVariant } from "./KeyButton";
import type { OverlayTone } from "./tone";
import "@/styles/ui.css";

type Backdrop = "opaque" | "blur" | "transparent";
type Size = "xs" | "sm" | "md" | "lg" | "full" | "cover";
type Placement = "auto" | "top" | "center" | "bottom";

export const MODAL_BACKDROPS: readonly Backdrop[] = ["opaque", "blur", "transparent"];
export const MODAL_SIZES: readonly Size[] = ["xs", "sm", "md", "lg", "full", "cover"];
export const MODAL_PLACEMENTS: readonly Placement[] = ["auto", "top", "center", "bottom"];

const cap = (s: string) => variantLabel(s, "");

/** One trigger key + HeroUI Modal. Every showcase demo is a configuration of this. */
function DemoModal({ label, triggerVariant = "secondary", triggerTone, backdrop, size, placement, scroll, tone = "neutral", icon, title, body, confirm, confirmVariant = "primary", isDismissable = true, isKeyboardDismissDisabled }: {
    label: string; triggerVariant?: KeyButtonVariant; triggerTone?: KeyButtonTone; backdrop?: Backdrop; size?: Size; placement?: Placement; scroll?: "inside" | "outside";
    tone?: OverlayTone; icon?: ReactNode; title: string; body: ReactNode; confirm?: string; confirmVariant?: KeyButtonVariant;
    isDismissable?: boolean; isKeyboardDismissDisabled?: boolean;
}) {
    const state = useOverlayState();
    return (
        <>
            <KeyButton size="sm" variant={triggerVariant} tone={triggerTone} aria-haspopup="dialog" onPress={state.open}>{label}</KeyButton>
            <Modal state={state}>
                <Modal.Backdrop variant={backdrop} isDismissable={isDismissable} isKeyboardDismissDisabled={isKeyboardDismissDisabled}>
                    <Modal.Container size={size} placement={placement} scroll={scroll}>
                        <Modal.Dialog>
                            {isDismissable && <Modal.CloseTrigger aria-label="Close" />}
                            <Modal.Header>
                                {icon && <Modal.Icon className={`modal-tone modal-tone--${tone}`}>{icon}</Modal.Icon>}
                                <Modal.Heading>{title}</Modal.Heading>
                            </Modal.Header>
                            <Modal.Body>{body}</Modal.Body>
                            <Modal.Footer>
                                <KeyButton size="sm" variant="ghost" onPress={state.close}>{confirm ? "Cancel" : "Close"}</KeyButton>
                                {confirm && <KeyButton size="sm" variant={confirmVariant} onPress={state.close}>{confirm}</KeyButton>}
                            </Modal.Footer>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </>
    );
}

const SHORT = <p>Longer tests give a steadier WPM reading. You can change the length any time from the toolbar.</p>;
const LONG = <>{Array.from({ length: 12 }, (_, i) => <p key={i}>Lesson {i + 1}: keep your fingers on the home row, look at the screen, and let accuracy come before speed. Short daily sessions beat one long weekly session.</p>)}</>;

export function ModalBasicDemo() {
    return <DemoModal label="Open modal" triggerVariant="primary" icon={<Keyboard size={20} />} title="Test length" body={SHORT} confirm="Save" />;
}

export function ModalBackdropDemo() {
    return <div className="cmp-row">{MODAL_BACKDROPS.map(b => <DemoModal key={b} label={cap(b)} backdrop={b} icon={<Info size={20} />} tone="accent" title={`${cap(b)} backdrop`} body={SHORT} />)}</div>;
}

export function ModalSizeDemo() {
    return <div className="cmp-row">{MODAL_SIZES.map(s => <DemoModal key={s} label={s} size={s} title={`Size: ${s}`} body={SHORT} />)}</div>;
}

export function ModalPlacementDemo() {
    return <div className="cmp-row">{MODAL_PLACEMENTS.map(p => <DemoModal key={p} label={cap(p)} placement={p} title={`Placement: ${p}`} body={<p>{p === "auto" ? "Centred on desktop, a bottom sheet on small screens." : `Pinned to the ${p} of the viewport.`}</p>} />)}</div>;
}

export function ModalScrollDemo() {
    return (
        <div className="cmp-row">
            <DemoModal label="Scroll inside" scroll="inside" title="Body scrolls" body={LONG} />
            <DemoModal label="Scroll outside" scroll="outside" title="Page scrolls" body={LONG} />
        </div>
    );
}

export function ModalToneDemo() {
    return (
        <div className="cmp-row">
            <DemoModal label="Accent" triggerVariant="primary" tone="accent" icon={<Keyboard size={20} />} title="Try a 60-second test" body={SHORT} confirm="Start test" />
            <DemoModal label="Success" triggerVariant="ghost" triggerTone="success" tone="success" icon={<Check size={20} />} title="History synced" body={<p>Your last 20 results are saved to your account.</p>} confirm="View history" confirmVariant="success" />
            <DemoModal label="Warning" triggerVariant="ghost" triggerTone="warning" tone="warning" icon={<AlertTriangle size={20} />} title="Leave the race?" body={<p>Your progress in this race won't be saved.</p>} confirm="Leave" confirmVariant="warning" />
            <DemoModal label="Danger" triggerVariant="danger" tone="danger" icon={<Trash2 size={20} />} title="Delete all history?" body={<p>This removes every saved result from this device. It can't be undone.</p>} confirm="Delete" confirmVariant="danger" />
        </div>
    );
}

export function ModalRequiredDemo() {
    return <DemoModal label="Required choice" tone="warning" icon={<AlertTriangle size={20} />} isDismissable={false} isKeyboardDismissDisabled title="Unsaved custom text"
        body={<p>No close button, outside click or Escape: the user must pick an action.</p>} confirm="Save text" />;
}

/** ConfirmDialog (replaces window.confirm): danger confirm key by default. */
export function ModalConfirmDemo() {
    const [open, setOpen] = useState(false);
    const [done, setDone] = useState<string | null>(null);
    return (
        <div className="cmp-row">
            <KeyButton size="sm" variant="danger" aria-haspopup="dialog" onPress={() => setOpen(true)}>Reset history</KeyButton>
            {done && <span className="cmp-text">{done}</span>}
            <ConfirmDialog isOpen={open} onOpenChange={setOpen} title="Reset history?" confirmLabel="Reset" onConfirm={() => setDone("History reset (demo).")}>
                This removes every saved result from this device. It can't be undone.
            </ConfirmDialog>
        </div>
    );
}
