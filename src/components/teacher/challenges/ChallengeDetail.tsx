import { useState } from "react";
import { Card, Chip } from "@heroui/react";
import { ArrowLeft, BellRing } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import { teacherApi } from "@/lib/teacher/api";
import { completionCount, dueLabel, kindLabel, targetsLabel } from "@/lib/teacher/challengeRun";
import type { ChallengeDetail } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-challenges.css";

/** Completion matrix for one challenge plus a nudge to students who are not done. */
export default function ChallengeDetailView({ detail, onBack, onEdit }: { detail: ChallengeDetail; onBack: () => void; onEdit: () => void }) {
    const { challenge, results } = detail;
    const { done, total } = completionCount(results);
    const waiting = results.filter(r => !r.completed);
    const [message, setMessage] = useState(`Reminder: please complete the challenge "${challenge.title}".`);
    const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
    const [sending, setSending] = useState(false);

    const nudge = async () => {
        if (!waiting.length || !message.trim()) return;
        setSending(true); setStatus(null);
        try {
            const r = await teacherApi.sendFeedback({ linkIds: waiting.map(w => w.linkId), body: message.trim(), challengeId: challenge.id });
            setStatus({ kind: "ok", text: `Nudge sent to ${r.sent} student${r.sent === 1 ? "" : "s"}.` });
        } catch (e) {
            setStatus({ kind: "error", text: e instanceof Error ? e.message : "Couldn't send the nudge." });
        }
        setSending(false);
    };

    return (
        <div className="chl-page">
            <div className="chl-head">
                <div>
                    <h1 className="chl-title">{challenge.title}</h1>
                    <p className="chl-sub">{kindLabel(challenge.kind)} · Target: {targetsLabel(challenge)} · {dueLabel(challenge.dueAt)} · {done} of {total} done</p>
                </div>
                <div className="chl-actions">
                    <KeyButton variant="ghost" size="sm" onPress={onBack}><ArrowLeft size={14} aria-hidden="true" />All challenges</KeyButton>
                    <KeyButton variant="secondary" size="sm" onPress={onEdit}>Edit</KeyButton>
                </div>
            </div>
            {challenge.instructions && <p className="chl-instructions">{challenge.instructions}</p>}
            {results.length === 0 ? (
                <div className="chl-empty"><p>No students are assigned yet.</p></div>
            ) : (
                <Card>
                    <div className="chl-table-wrap">
                        <table className="chl-table">
                            <caption className="chl-sr">Completion for {challenge.title}</caption>
                            <thead><tr><th scope="col">Student</th><th scope="col">State</th><th scope="col">Best WPM</th><th scope="col">Best accuracy</th><th scope="col">Target</th></tr></thead>
                            <tbody>
                                {results.map(r => (
                                    <tr key={r.linkId}>
                                        <th scope="row" style={{ textTransform: "none", letterSpacing: 0, fontSize: "inherit", color: "inherit", fontWeight: 500 }}>{r.displayName}</th>
                                        <td><Chip size="sm" variant="soft" color={r.completed ? "success" : "warning"}><Chip.Label>{r.completed ? "Done" : "Not done"}</Chip.Label></Chip></td>
                                        <td>{r.bestWpm != null ? Math.round(r.bestWpm) : "-"}</td>
                                        <td>{r.bestAccuracy != null ? `${Math.round(r.bestAccuracy)}%` : "-"}</td>
                                        <td>{!r.completed ? "-" : <Chip size="sm" variant="soft" color={r.metTarget ? "success" : "danger"}><Chip.Label>{r.metTarget ? "Met" : "Not met"}</Chip.Label></Chip>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
            {waiting.length > 0 && challenge.status === "active" && (
                <Card className="chl-nudge">
                    <h2 className="chl-h2">Nudge {waiting.length} student{waiting.length === 1 ? "" : "s"} who {waiting.length === 1 ? "isn't" : "aren't"} done</h2>
                    <div className="chl-field">
                        <label htmlFor="chl-nudge-msg">Message</label>
                        <textarea id="chl-nudge-msg" className="chl-textarea" style={{ minHeight: "4rem", fontFamily: "inherit" }} value={message} maxLength={1000} onChange={e => setMessage(e.target.value)} />
                    </div>
                    <div className="chl-actions">
                        <KeyButton variant="primary" isDisabled={sending || !message.trim()} onPress={() => void nudge()}><BellRing size={16} aria-hidden="true" />{sending ? "Sending..." : "Send nudge"}</KeyButton>
                    </div>
                    {status && <p className={status.kind === "ok" ? "chl-note" : "chl-error"} role={status.kind === "ok" ? "status" : "alert"}>{status.text}</p>}
                </Card>
            )}
        </div>
    );
}
