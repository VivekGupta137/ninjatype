import { useState } from "react";
import { Alert, Card, Chip } from "@heroui/react";
import KeyButton from "@/components/ui/KeyButton";
import { teacherApi, TeacherApiError } from "@/lib/teacher/api";
import type { RosterEntry } from "@/lib/teacher/types";

/** Pending join requests with approve/decline. `onLimit` fires on a limit_reached error so the page can show the upgrade modal. */
export default function PendingRequests({ pending, onChanged, onLimit }: { pending: RosterEntry[]; onChanged: (entry: RosterEntry, action: "approve" | "decline") => void; onLimit: () => void }) {
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    if (!pending.length) return null;
    const act = async (s: RosterEntry, action: "approve" | "decline") => {
        setBusy(s.linkId); setError(null);
        try { const r = await teacherApi.updateLink(s.linkId, { action }); onChanged(r.student ?? s, action); }
        catch (e) {
            if (e instanceof TeacherApiError && e.code === "limit_reached") onLimit();
            else setError(e instanceof Error ? e.message : "Could not update that request.");
        } finally { setBusy(null); }
    };
    return (
        <Card className="tdb-card" aria-labelledby="tdb-pending-title">
            <Card.Header>
                <div className="tdb-card-head"><Card.Title id="tdb-pending-title">Join requests</Card.Title><Chip size="sm" variant="soft" color="accent"><Chip.Label>{pending.length} pending</Chip.Label></Chip></div>
                <Card.Description>Approve students you know. Declined students can ask again with the code.</Card.Description>
            </Card.Header>
            <Card.Content>
                {error && <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Description>{error}</Alert.Description></Alert.Content></Alert>}
                <ul className="tdb-pending">
                    {pending.map(s => (
                        <li key={s.linkId}>
                            <span className="tdb-pending-name">{s.displayName}<small>Requested {new Date(s.requestedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small></span>
                            <span className="tdb-actions">
                                <KeyButton size="sm" variant="primary" isDisabled={busy !== null} onPress={() => { void act(s, "approve"); }}>Approve<span className="tdb-sr"> {s.displayName}</span></KeyButton>
                                <KeyButton size="sm" variant="ghost" isDisabled={busy !== null} onPress={() => { void act(s, "decline"); }}>Decline<span className="tdb-sr"> {s.displayName}</span></KeyButton>
                            </span>
                        </li>
                    ))}
                </ul>
            </Card.Content>
        </Card>
    );
}
