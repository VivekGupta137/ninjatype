import { useEffect, useState } from "react";
import { LoadingRow } from "@/components/ui/Feedback";
import { useStore } from "@nanostores/react";
import { Card, Checkbox, Chip, Label, Modal, Switch, ToggleButton, ToggleButtonGroup, useOverlayState } from "@heroui/react";
import { GraduationCap } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import Notice from "@/components/ui/Notice";
import { studentApi } from "@/lib/teacher/api";
import type { BackfillRange } from "@/lib/teacher/studentShare";
import type { LinkStatus, StudentLink } from "@/lib/teacher/types";
import { $forwardState, hydrateTeacherLink, loadTeacherLink, sendHistory, setSharing, setTeacherLink, $teacherLink } from "@/store/classroom";
import JoinTeacher from "./JoinTeacher";
import "@/styles/ui.css";
import "@/styles/classroom.css";

const RANGES: { id: BackfillRange; label: string }[] = [{ id: "30", label: "Last 30 days" }, { id: "90", label: "Last 90 days" }, { id: "all", label: "All" }, { id: "none", label: "None" }];

/** Status chip label for a link; `limited` shows neutral copy and never billing detail. */
export function statusChip(link: StudentLink): { label: string; color: "default" | "success" | "warning" } {
    if (link.limited && link.status === "pending") return { label: "Waiting for teacher", color: "default" };
    const map: Partial<Record<LinkStatus, { label: string; color: "default" | "success" | "warning" }>> = {
        pending: { label: "Pending", color: "warning" }, active: { label: "Active", color: "success" }, paused: { label: "Paused", color: "warning" },
    };
    return map[link.status] ?? { label: "Not linked", color: "default" };
}

const joinParam = () => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("join") ?? "";

/** Student card on /classroom/ and /settings/: join by code, or manage the linked teacher. */
export default function MyTeacherPanel({ compact = false }: { compact?: boolean }) {
    const state = useStore($teacherLink);
    const [join, setJoin] = useState("");
    useEffect(() => { hydrateTeacherLink(); void loadTeacherLink(); setJoin(joinParam()); }, []);

    const heading = compact ? null : <h2 className="cls-h2"><GraduationCap size={20} aria-hidden="true" /> My teacher</h2>;
    if (state.status !== "ready") return <Card className="cls-card"><Card.Content>{heading}<LoadingRow>Loading…</LoadingRow></Card.Content></Card>;
    if (state.signedOut) return (
        <Card className="cls-card"><Card.Content>
            {heading}
            <p className="cls-note">Sign in to join your teacher's classroom{join ? " with the code you were sent" : ""}.</p>
            <div className="cls-actions"><KeyLink href="/account/" variant="primary">Sign in or create an account</KeyLink></div>
        </Card.Content></Card>
    );
    if (!state.link) return (
        <Card className="cls-card"><Card.Content>
            {heading}
            <p className="cls-note">Got a join code? Your teacher can see your progress only after you join and agree.</p>
            <JoinTeacher initialCode={join} />
        </Card.Content></Card>
    );
    return <LinkedCard link={state.link} compact={compact} />;
}

function LinkedCard({ link, compact }: { link: StudentLink; compact: boolean }) {
    const forward = useStore($forwardState);
    const chip = statusChip(link);
    const [range, setRange] = useState<BackfillRange>("30");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [note, setNote] = useState<string | null>(null);
    const [purge, setPurge] = useState(true);
    const [switching, setSwitching] = useState(false);
    const leave = useOverlayState();
    const canShare = link.status === "active";

    const run = async (task: () => Promise<unknown>, done?: string) => {
        setBusy(true); setError(null); setNote(null);
        try { await task(); if (done) setNote(done); }
        catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Try again."); }
        finally { setBusy(false); }
    };
    const confirmLeave = () => run(async () => { await studentApi.leave(purge); setTeacherLink(null); leave.close(); });

    return (
        <Card className="cls-card"><Card.Content>
            {!compact && <h2 className="cls-h2"><GraduationCap size={20} aria-hidden="true" /> My teacher</h2>}
            <div className="cls-teacher">
                <div className="cls-teacher-name">
                    <strong>{link.teacherName}</strong>
                    {link.school && <span className="cls-note">{link.school}</span>}
                </div>
                <Chip size="sm" variant="soft" color={chip.color}><Chip.Label>{chip.label}</Chip.Label></Chip>
            </div>
            {link.status === "pending" && <p className="cls-note">{link.limited ? "Your teacher hasn't been able to accept you yet. Nothing is shared until they do." : "Waiting for your teacher to accept. Nothing is shared until they do."}</p>}
            {link.status === "paused" && <p className="cls-note">This link is paused by your teacher's account. Nothing new is shared right now.</p>}

            {canShare && (
                <div className="cls-section">
                    <Switch isSelected={link.shareEnabled} isDisabled={busy} onChange={on => void run(() => setSharing(on, "none"))}>
                        <Switch.Control><Switch.Thumb /></Switch.Control>
                        <Switch.Content><Label>Share my progress</Label></Switch.Content>
                    </Switch>
                    <p className="cls-note">{link.shareEnabled ? "New sessions are sent to your teacher automatically. Challenge results always are." : "Off: your teacher sees nothing except results of challenges they set."}</p>
                    {forward.lastError && link.shareEnabled && <Notice tone="danger" role="alert">Could not send sessions yet ({forward.lastError}). It will retry.</Notice>}
                </div>
            )}

            {canShare && !compact && (
                <div className="cls-section">
                    <h3 className="cls-h3">Send my history so far</h3>
                    <ToggleButtonGroup className="key-group" aria-label="How much history to send" selectionMode="single" disallowEmptySelection selectedKeys={new Set([range])}
                        onSelectionChange={keys => { const v = [...keys][0] as BackfillRange | undefined; if (v) setRange(v); }}>
                        {RANGES.map(r => <ToggleButton key={r.id} id={r.id} className="key-btn key-btn--ghost">{r.label}</ToggleButton>)}
                    </ToggleButtonGroup>
                    <div className="cls-actions">
                        <KeyButton isDisabled={busy || range === "none"} onPress={() => void run(async () => { if (!link.shareEnabled) await setSharing(true, range); else await sendHistory(range); }, "Sent. New sessions follow automatically.")}>
                            {link.shareEnabled ? "Send history" : "Turn on and send history"}
                        </KeyButton>
                    </div>
                </div>
            )}

            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            {note && <Notice tone="success" role="status">{note}</Notice>}

            <div className="cls-actions cls-actions--end">
                {!compact && <KeyButton variant="ghost" onPress={() => setSwitching(s => !s)} aria-expanded={switching}>Switch teacher</KeyButton>}
                {compact && <KeyLink href="/classroom/" variant="ghost">Open classroom</KeyLink>}
                <KeyButton variant="danger" onPress={leave.open}>Leave teacher</KeyButton>
            </div>
            {switching && !compact && <div className="cls-switch"><JoinTeacher replacing onDone={() => setSwitching(false)} /></div>}

            <Modal state={leave}>
                <Modal.Backdrop>
                    <Modal.Container scroll="inside">
                        <Modal.Dialog aria-label="Leave teacher">
                            <Modal.CloseTrigger />
                            <Modal.Header><Modal.Heading>Stop sharing with {link.teacherName}?</Modal.Heading></Modal.Header>
                            <Modal.Body>
                                <p className="cls-note">You leave this classroom. Your account and history stay as they are.</p>
                                <Checkbox isSelected={purge} onChange={setPurge}>
                                    <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
                                    <Checkbox.Content><Label>Also delete what I already shared</Label></Checkbox.Content>
                                </Checkbox>
                                {error && <Notice tone="danger" role="alert">{error}</Notice>}
                            </Modal.Body>
                            <Modal.Footer>
                                <KeyButton onPress={leave.close}>Cancel</KeyButton>
                                <KeyButton variant="danger" isDisabled={busy} onPress={() => void confirmLeave()}>{busy ? "Leaving…" : "Leave teacher"}</KeyButton>
                            </Modal.Footer>
                        </Modal.Dialog>
                    </Modal.Container>
                </Modal.Backdrop>
            </Modal>
        </Card.Content></Card>
    );
}
