import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { Chip, Modal, useOverlayState } from "@heroui/react";
import { GraduationCap } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import { $teacherLink, hydrateTeacherLink, setSharing } from "@/store/classroom";
import "@/styles/ui.css";
import "@/styles/classroom.css";

/**
 * Result screen / history: "Share with <teacher>" when sharing is off (after a confirm), a "Shared with teacher" chip when on,
 * nothing without an active link. `since` is the earliest session timestamp to include (defaults to now: new sessions only).
 */
export default function ShareWithTeacher({ since }: { since?: number }) {
    const { link } = useStore($teacherLink);
    const confirm = useOverlayState();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => { hydrateTeacherLink(); }, []);
    if (!link || link.status !== "active") return null;
    if (link.shareEnabled) return <Chip size="sm" variant="soft" color="success"><Chip.Label>Shared with teacher</Chip.Label></Chip>;

    const turnOn = async () => {
        setBusy(true); setError(null);
        try { await setSharing(true, "none", since); confirm.close(); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not turn on sharing."); }
        finally { setBusy(false); }
    };
    return (
        <>
            <KeyButton onPress={confirm.open}><GraduationCap size={16} aria-hidden="true" /> Share with {link.teacherName}</KeyButton>
            <Modal state={confirm}>
                <Modal.Backdrop>
                    <Modal.Container>
                        <Modal.Dialog aria-label="Share progress with your teacher">
                            <Modal.CloseTrigger />
                            <Modal.Header><Modal.Heading>Share with {link.teacherName}?</Modal.Heading></Modal.Header>
                            <Modal.Body>
                                <p className="cls-note">This turns on "Share my progress". {since ? "This result and your future sessions" : "Your future sessions"} (WPM, accuracy, errors, duration, mode, key and finger stats) will be sent. Your custom text, themes and email are never shared. You can turn it off any time on the Classroom page.</p>
                                {error && <Notice tone="danger" role="alert">{error}</Notice>}
                            </Modal.Body>
                            <Modal.Footer>
                                <KeyButton onPress={confirm.close}>Cancel</KeyButton>
                                <KeyButton variant="primary" isActive isDisabled={busy} onPress={() => void turnOn()}>{busy ? "Turning on…" : "Share"}</KeyButton>
                            </Modal.Footer>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </>
    );
}
