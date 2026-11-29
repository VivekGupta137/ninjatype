import { useState } from "react";
import { Alert, Card, Input, Label, Modal, Switch, TextField } from "@heroui/react";
import { KeyRound, RefreshCw } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import TeacherNav from "./TeacherNav";
import TeacherGate from "./dashboard/TeacherGate";
import BillingCard from "./dashboard/BillingCard";
import JoinCodeCard from "./dashboard/JoinCodeCard";
import { teacherApi } from "@/lib/teacher/api";
import type { TeacherState } from "@/lib/teacher/types";
import "@/styles/teacher-dashboard.css";

function ProfileCard({ teacher, onTeacher }: { teacher: TeacherState; onTeacher: (t: TeacherState) => void }) {
    const [name, setName] = useState(teacher.displayName);
    const [school, setSchool] = useState(teacher.school ?? "");
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const dirty = name.trim() !== teacher.displayName || school.trim() !== (teacher.school ?? "");
    const save = async () => {
        if (!name.trim()) { setMsg({ ok: false, text: "Display name can't be empty." }); return; }
        setBusy(true); setMsg(null);
        try { onTeacher((await teacherApi.update({ displayName: name.trim(), school: school.trim() || null })).teacher); setMsg({ ok: true, text: "Saved." }); }
        catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not save." }); }
        finally { setBusy(false); }
    };
    return (
        <Card className="tdb-card" aria-labelledby="tdb-profile-title">
            <Card.Header><Card.Title id="tdb-profile-title">Profile</Card.Title><Card.Description>Students see this when they join your class.</Card.Description></Card.Header>
            <Card.Content>
                <form className="tdb-form" noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
                    <TextField value={name} onChange={setName} isDisabled={busy}><Label>Display name</Label><Input maxLength={60} /></TextField>
                    <TextField value={school} onChange={setSchool} isDisabled={busy}><Label>School (optional)</Label><Input maxLength={80} /></TextField>
                    <div className="tdb-actions"><KeyButton variant="primary" type="submit" isDisabled={busy || !dirty}>{busy ? "Saving…" : "Save profile"}</KeyButton></div>
                    {msg && <p className="tdb-status" role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
                </form>
            </Card.Content>
        </Card>
    );
}

function CodeCard({ teacher, onTeacher }: { teacher: TeacherState; onTeacher: (t: TeacherState) => void }) {
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [autoBusy, setAutoBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const rotate = async () => {
        setBusy(true); setError(null);
        try { const { joinCode } = await teacherApi.rotateCode(); onTeacher({ ...teacher, joinCode }); setConfirm(false); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not rotate the code."); }
        finally { setBusy(false); }
    };
    const setAuto = async (autoAccept: boolean) => {
        setAutoBusy(true); setError(null);
        try { onTeacher((await teacherApi.update({ autoAccept })).teacher); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not update auto-accept."); }
        finally { setAutoBusy(false); }
    };
    return (
        <>
            <JoinCodeCard teacher={teacher} />
            <Card className="tdb-card" aria-labelledby="tdb-access-title">
                <Card.Header><div className="tdb-card-head"><KeyRound size={16} aria-hidden="true" /><Card.Title id="tdb-access-title">Joining</Card.Title></div></Card.Header>
                <Card.Content>
                    <Switch isSelected={teacher.autoAccept} isDisabled={autoBusy} onChange={v => { void setAuto(v); }}>
                        <Switch.Control><Switch.Thumb /></Switch.Control>
                        <Switch.Content><Label>Auto-accept students who use my code</Label></Switch.Content>
                    </Switch>
                    <p className="tdb-note">Auto-accept stops at your plan limit ({teacher.studentLimit} students); further requests wait for you to upgrade.</p>
                    <div className="tdb-actions"><KeyButton onPress={() => setConfirm(true)}><RefreshCw size={14} aria-hidden="true" />Rotate join code</KeyButton></div>
                    {error && <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Description>{error}</Alert.Description></Alert.Content></Alert>}
                </Card.Content>
            </Card>
            <Modal isOpen={confirm} onOpenChange={o => { if (!o && !busy) setConfirm(false); }}>
                <Modal.Backdrop><Modal.Container>
                    <Modal.Dialog aria-label="Rotate join code" className="tdb-modal">
                        <Modal.CloseTrigger />
                        <Modal.Header><Modal.Icon><RefreshCw /></Modal.Icon><Modal.Heading>Rotate your join code?</Modal.Heading></Modal.Header>
                        <Modal.Body><p>The current code and join link stop working immediately. Students already in your class are not affected. Reprint any posters.</p></Modal.Body>
                        <Modal.Footer>
                            <KeyButton variant="ghost" isDisabled={busy} onPress={() => setConfirm(false)}>Cancel</KeyButton>
                            <KeyButton variant="danger" isDisabled={busy} onPress={() => { void rotate(); }}>{busy ? "Rotating…" : "Rotate code"}</KeyButton>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container></Modal.Backdrop>
            </Modal>
        </>
    );
}

/** /teacher/settings/: profile, join code, auto-accept and billing. */
export default function TeacherSettings() {
    return (
        <TeacherGate current="settings">
            {(teacher, setTeacher) => (
                <div className="tdb-page">
                    <TeacherNav current="settings" />
                    <header className="tdb-header"><div><h1>Teacher settings</h1><p className="tdb-lede">Profile, join code and plan.</p></div></header>
                    <ProfileCard teacher={teacher} onTeacher={setTeacher} />
                    <CodeCard teacher={teacher} onTeacher={setTeacher} />
                    <BillingCard teacher={teacher} onTeacher={setTeacher} />
                </div>
            )}
        </TeacherGate>
    );
}
