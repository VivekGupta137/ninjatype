import { useEffect, useState } from "react";
import { Alert, Label, Modal, TextField } from "@heroui/react";
import { TextArea } from "@heroui/react";
import { MessageSquare } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import { teacherApi } from "@/lib/teacher/api";
import { TEACHER_LIMITS } from "@/lib/teacher/types";

/** Bulk feedback composer for the selected students. */
export default function FeedbackModal({ linkIds, isOpen, onClose, onSent }: { linkIds: string[]; isOpen: boolean; onClose: () => void; onSent: (n: number) => void }) {
    const [body, setBody] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => { if (isOpen) { setBody(""); setError(null); setBusy(false); } }, [isOpen]);
    const send = async () => {
        if (!body.trim()) { setError("Write a message first."); return; }
        setBusy(true); setError(null);
        try { const r = await teacherApi.sendFeedback({ linkIds, body: body.trim() }); onSent(r.sent); onClose(); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not send feedback."); setBusy(false); }
    };
    return (
        <Modal isOpen={isOpen} onOpenChange={o => { if (!o && !busy) onClose(); }}>
            <Modal.Backdrop>
                <Modal.Container>
                    <Modal.Dialog aria-label="Send feedback" className="tdb-modal">
                        <Modal.CloseTrigger />
                        <Modal.Header><Modal.Icon><MessageSquare /></Modal.Icon><Modal.Heading>Send feedback to {linkIds.length} {linkIds.length === 1 ? "student" : "students"}</Modal.Heading></Modal.Header>
                        <Modal.Body>
                            <TextField value={body} onChange={setBody} isDisabled={busy}>
                                <Label>Message</Label>
                                <TextArea rows={5} maxLength={TEACHER_LIMITS.feedbackMax} placeholder="Nice work this week. Keep your accuracy above 95%." />
                            </TextField>
                            <p className="tdb-note">{body.length} / {TEACHER_LIMITS.feedbackMax}</p>
                            {error && <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Description>{error}</Alert.Description></Alert.Content></Alert>}
                        </Modal.Body>
                        <Modal.Footer>
                            <KeyButton variant="ghost" isDisabled={busy} onPress={onClose}>Cancel</KeyButton>
                            <KeyButton variant="primary" isDisabled={busy} onPress={() => { void send(); }}>{busy ? "Sending…" : "Send"}</KeyButton>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}
