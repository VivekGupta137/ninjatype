import PageHeader from "@/components/ui/PageHeader";
import { useState } from "react";
import { Chip, Modal, TextField, Input, Label, useOverlayState } from "@heroui/react";
import { Pencil, UserMinus } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import { teacherApi } from "@/lib/teacher/api";
import type { RosterEntry } from "@/lib/teacher/types";
import { STATUS_CHIP, relativeTime, studentName } from "./studentStats";
import "@/styles/ui.css";

export default function StudentHeader({ student, onChange, onRemoved }: { student: RosterEntry; onChange: (s: RosterEntry) => void; onRemoved: () => void }) {
    const [editing, setEditing] = useState(false);
    const [nickname, setNickname] = useState("");
    const [group, setGroup] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const removeModal = useOverlayState();
    const status = STATUS_CHIP[student.status] ?? STATUS_CHIP.active;

    const startEdit = () => { setNickname(student.nickname ?? ""); setGroup(student.groupLabel ?? ""); setError(null); setEditing(true); };
    const save = async () => {
        setBusy(true); setError(null);
        try {
            const { student: next } = await teacherApi.updateLink(student.linkId, { nickname: nickname.trim() || null, groupLabel: group.trim() || null });
            onChange(next); setEditing(false);
        } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };
    const remove = async () => {
        setBusy(true); setError(null);
        try { await teacherApi.updateLink(student.linkId, { action: "remove" }); removeModal.close(); onRemoved(); }
        catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };

    return (
        <div className="tdt-header">
            <PageHeader size="md" title={studentName(student)}
                lede={<div className="tdt-chips">
                    <Chip size="sm" variant="soft" color={status.color}><Chip.Label>{status.label}</Chip.Label></Chip>
                    {student.groupLabel && <Chip size="sm" variant="soft"><Chip.Label>{student.groupLabel}</Chip.Label></Chip>}
                    <Chip size="sm" variant="soft"><Chip.Label>Last practice: {relativeTime(student.lastSessionAt)}</Chip.Label></Chip>
                </div>}
                actions={<>
                    <KeyButton size="sm" onPress={startEdit} isDisabled={editing}><Pencil size={14} aria-hidden="true" />Edit name &amp; group</KeyButton>
                    <KeyButton size="sm" variant="danger" onPress={() => { setError(null); removeModal.open(); }}><UserMinus size={14} aria-hidden="true" />Remove student</KeyButton>
                </>} />

            {editing && (
                <form className="tdt-edit" onSubmit={e => { e.preventDefault(); void save(); }}>
                    <TextField value={nickname} onChange={setNickname}>
                        <Label>Nickname</Label>
                        <Input placeholder={student.displayName} maxLength={40} />
                    </TextField>
                    <TextField value={group} onChange={setGroup}>
                        <Label>Group</Label>
                        <Input placeholder="e.g. Period 3" maxLength={40} />
                    </TextField>
                    <div className="tdt-edit-actions">
                        <KeyButton type="submit" variant="primary" size="sm" isDisabled={busy}>{busy ? "Saving…" : "Save"}</KeyButton>
                        <KeyButton size="sm" variant="ghost" onPress={() => setEditing(false)} isDisabled={busy}>Cancel</KeyButton>
                    </div>
                    {error && <Notice className="tdt-error" tone="danger" role="alert">{error}</Notice>}
                </form>
            )}

            <Modal state={removeModal}>
                <Modal.Backdrop>
                    <Modal.Container>
                        <Modal.Dialog aria-label="Remove student" className="tdt-modal">
                            <Modal.CloseTrigger />
                            <Modal.Header><Modal.Heading>Remove {studentName(student)}?</Modal.Heading></Modal.Header>
                            <Modal.Body>
                                <p>They will no longer appear in your roster and their practice data will stop being shared with you. They can rejoin with your class code.</p>
                                {error && <Notice tone="danger" role="alert">{error}</Notice>}
                            </Modal.Body>
                            <Modal.Footer>
                                <KeyButton variant="ghost" onPress={removeModal.close} isDisabled={busy}>Cancel</KeyButton>
                                <KeyButton variant="danger" onPress={() => void remove()} isDisabled={busy}>{busy ? "Removing…" : "Remove student"}</KeyButton>
                            </Modal.Footer>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </div>
    );
}
