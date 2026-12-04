import { useState } from "react";
import { Card, Input, Label, Modal, TextField, useOverlayState } from "@heroui/react";
import { GraduationCap, ShieldCheck } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import { studentApi } from "@/lib/teacher/api";
import { cleanJoinCode } from "@/lib/teacher/studentShare";
import { TEACHER_LIMITS } from "@/lib/teacher/types";
import { setTeacherLink } from "@/store/classroom";
import "@/styles/ui.css";
import "@/styles/classroom.css";

type Preview = { displayName: string; school: string | null };

/** What a teacher can see once a student joins. Kept next to the consent modal so the list and the promise stay in sync. */
const SHARED = ["Speed (WPM) and accuracy", "Errors and session duration", "Practice mode and word list or quote set", "Key and finger statistics"];
const NOT_SHARED = ["Your custom-material text", "Your themes and settings", "Your email address"];

/** Join by code: code -> preview card -> consent modal -> join. `replacing` warns that a current teacher will be replaced. */
export default function JoinTeacher({ initialCode = "", replacing = false, onDone }: { initialCode?: string; replacing?: boolean; onDone?: () => void }) {
    const [code, setCode] = useState(() => cleanJoinCode(initialCode));
    const [preview, setPreview] = useState<Preview | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const consent = useOverlayState();

    const lookup = async () => {
        if (code.length < TEACHER_LIMITS.joinCodeLength) { setError(`Join codes have ${TEACHER_LIMITS.joinCodeLength} characters.`); return; }
        setBusy(true); setError(null);
        try { setPreview((await studentApi.preview(code)).teacher); }
        catch (e) { setPreview(null); setError(e instanceof Error ? e.message : "Could not check that code."); }
        finally { setBusy(false); }
    };
    const join = async () => {
        setBusy(true); setError(null);
        try { setTeacherLink((await studentApi.join(code)).link); consent.close(); setPreview(null); setCode(""); onDone?.(); }
        catch (e) { consent.close(); setError(e instanceof Error ? e.message : "Could not join."); }
        finally { setBusy(false); }
    };

    return (
        <div className="cls-join">
            <form className="cls-join-form" noValidate onSubmit={e => { e.preventDefault(); void lookup(); }}>
                <TextField className="cls-code-field" value={code} onChange={v => { setCode(cleanJoinCode(v)); setPreview(null); setError(null); }}>
                    <Label>Join code from your teacher</Label>
                    <Input className="cls-code-input" placeholder="ABCD2345" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={TEACHER_LIMITS.joinCodeLength} />
                </TextField>
                <KeyButton type="submit" variant="primary" isDisabled={busy || !code}>{busy && !consent.isOpen ? "Checking…" : "Find teacher"}</KeyButton>
            </form>
            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            {preview && (
                <Card className="cls-preview">
                    <Card.Content>
                        <span className="cls-preview-icon" aria-hidden="true"><GraduationCap size={22} /></span>
                        <div className="cls-preview-text">
                            <strong>{preview.displayName}</strong>{preview.school ? <>, {preview.school}</> : null}
                            <span className="cls-note"> wants to add you to their classroom.</span>
                        </div>
                        <KeyButton variant="primary" isActive onPress={consent.open}>Review and join</KeyButton>
                    </Card.Content>
                </Card>
            )}
            <Modal state={consent}>
                <Modal.Backdrop>
                    <Modal.Container scroll="inside">
                        <Modal.Dialog aria-label="Share progress with your teacher">
                            <Modal.CloseTrigger />
                            <Modal.Header>
                                <Modal.Icon><ShieldCheck /></Modal.Icon>
                                <Modal.Heading>Join {preview?.displayName}'s classroom?</Modal.Heading>
                            </Modal.Header>
                            <Modal.Body className="cls-consent">
                                {replacing && <Notice tone="warning" role="status">This replaces your current teacher. They stop receiving new sessions.</Notice>}
                                <h3>Your teacher will see</h3>
                                <ul>{SHARED.map(s => <li key={s}>{s}</li>)}</ul>
                                <h3>Your teacher will not see</h3>
                                <ul>{NOT_SHARED.map(s => <li key={s}>{s}</li>)}</ul>
                                <p className="cls-note">Results of challenges your teacher sets always reach them, even if you turn general sharing off. You can pause sharing or leave any time.</p>
                            </Modal.Body>
                            <Modal.Footer>
                                <KeyButton onPress={consent.close}>Cancel</KeyButton>
                                <KeyButton variant="primary" isActive isDisabled={busy} onPress={() => void join()}>{busy ? "Joining…" : "Join classroom"}</KeyButton>
                            </Modal.Footer>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </div>
    );
}
