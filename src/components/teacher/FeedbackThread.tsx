import { useEffect, useRef, useState } from "react";
import { Card, Chip, Label, ListBox, Select, Skeleton, TextArea, TextField } from "@heroui/react";
import { Send } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import { teacherApi } from "@/lib/teacher/api";
import { TEACHER_LIMITS, type FeedbackMessage, type TypingSession } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-detail.css";

const TEMPLATES = ["Great improvement!", "Focus on accuracy", "Practise the home row"];
const stamp = (ts: number) => new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const sessionLabel = (s: TypingSession) => `${stamp(s.timestamp)} · ${s.wpm} WPM · ${s.accuracy}%`;

/** Teacher-side feedback thread for one student link. `disabled` makes it read-only (paused link). */
export default function FeedbackThread({ linkId, sessions = [], disabled = false }: { linkId?: string; sessions?: TypingSession[]; disabled?: boolean }) {
    const [messages, setMessages] = useState<FeedbackMessage[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [body, setBody] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const listRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        if (!linkId) return;
        let live = true;
        setMessages(null); setLoadError(null);
        teacherApi.feedback(linkId).then(r => { if (live) setMessages(r.messages); }).catch(e => { if (live) setLoadError((e as Error).message); });
        return () => { live = false; };
    }, [linkId]);

    useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages?.length]);

    if (!linkId) return null;
    const trimmed = body.trim();
    const canSend = !disabled && !sending && trimmed.length > 0 && body.length <= TEACHER_LIMITS.feedbackMax;
    const recent = sessions.slice().sort((a, b) => b.timestamp - a.timestamp).filter(s => s.id).slice(0, 30);

    const send = async () => {
        if (!canSend) return;
        const optimistic: FeedbackMessage = { id: `pending-${Date.now()}`, linkId, author: "teacher", body: trimmed, sessionId: sessionId || null, challengeId: null, createdAt: Date.now(), readAt: null };
        setSending(true); setSendError(null);
        setMessages(m => [...(m ?? []), optimistic]);
        try {
            await teacherApi.sendFeedback({ linkIds: [linkId], body: trimmed, ...(sessionId ? { sessionId } : {}) });
            setBody(""); setSessionId("");
        } catch (e) {
            setMessages(m => (m ?? []).filter(x => x.id !== optimistic.id));
            setSendError((e as Error).message);
        } finally { setSending(false); }
    };

    return (
        <Card className="tdt-feedback" aria-labelledby="tdt-feedback-heading">
            <Card.Header><Card.Title id="tdt-feedback-heading">Feedback</Card.Title></Card.Header>
            <Card.Content>
                {loadError ? <Notice tone="danger" role="alert">{loadError}</Notice>
                    : messages === null ? <Skeleton className="tdt-skel" role="status" aria-label="Loading feedback" />
                    : messages.length === 0 ? <p className="tdt-note">No messages yet. Send the first note below.</p>
                    : (
                        <ul className="tdt-thread" ref={listRef} aria-label="Feedback messages">
                            {messages.map(m => (
                                <li key={m.id} className={`tdt-msg tdt-msg--${m.author}`}>
                                    <span className="tdt-msg-meta">{m.author === "teacher" ? "You" : "Student"} · {stamp(m.createdAt)}{m.sessionId && <Chip size="sm" variant="soft"><Chip.Label>About a session</Chip.Label></Chip>}</span>
                                    <p>{m.body}</p>
                                </li>
                            ))}
                        </ul>
                    )}

                {disabled ? <Notice tone="neutral" icon={false}>This link is paused, so new feedback is turned off.</Notice> : (
                    <form className="tdt-composer" onSubmit={e => { e.preventDefault(); void send(); }}>
                        <div className="tdt-templates" role="group" aria-label="Quick templates">
                            {TEMPLATES.map(t => <KeyButton key={t} size="sm" variant="ghost" onPress={() => setBody(t)}>{t}</KeyButton>)}
                        </div>
                        <TextField className="tdt-field" value={body} onChange={setBody}>
                            <Label>Message</Label>
                            <TextArea rows={3} maxLength={TEACHER_LIMITS.feedbackMax} placeholder="Write a note to this student" />
                        </TextField>
                        <div className="tdt-composer-row">
                            {recent.length > 0 && (
                                <Select className="tdt-field tdt-field--select" value={sessionId || "__none"} onChange={v => setSessionId(v === "__none" ? "" : String(v ?? ""))}>
                                    <Label>Attach to a session (optional)</Label>
                                    <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
                                    <Select.Popover><ListBox>
                                        <ListBox.Item id="__none" textValue="No session"><Label>No session</Label></ListBox.Item>
                                        {recent.map(x => <ListBox.Item id={x.id!} key={x.id} textValue={sessionLabel(x)}><Label>{sessionLabel(x)}</Label></ListBox.Item>)}
                                    </ListBox></Select.Popover>
                                </Select>
                            )}
                            <span className="tdt-count" aria-live="polite">{body.length}/{TEACHER_LIMITS.feedbackMax}</span>
                            <KeyButton type="submit" variant="primary" isDisabled={!canSend}><Send size={14} aria-hidden="true" />{sending ? "Sending…" : "Send"}</KeyButton>
                        </div>
                        {sendError && <Notice tone="danger" role="alert">{sendError}</Notice>}
                    </form>
                )}
            </Card.Content>
        </Card>
    );
}
