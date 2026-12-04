import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip, Input, Label, Skeleton, TextField } from "@heroui/react";
import { MessageSquare, Send } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import { studentApi } from "@/lib/teacher/api";
import { TEACHER_LIMITS, type FeedbackMessage } from "@/lib/teacher/types";
import { $teacherLink, setTeacherLink } from "@/store/classroom";
import "@/styles/ui.css";
import "@/styles/classroom.css";

const when = (ts: number) => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Student inbox: teacher messages (marked read on open) and a one-line reply. */
export default function FeedbackPanel() {
    const { link } = useStore($teacherLink);
    const linkId = link?.linkId;
    const [messages, setMessages] = useState<FeedbackMessage[] | null>(null);
    const [unread, setUnread] = useState(0);
    const [reply, setReply] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!linkId) { setMessages(null); return; }
        let live = true;
        (async () => {
            try {
                const r = await studentApi.feedback();
                if (!live) return;
                setMessages([...r.messages].sort((a, b) => a.createdAt - b.createdAt));
                setUnread(r.unread);
                if (r.unread > 0) {
                    await studentApi.markRead();
                    const current = $teacherLink.get().link;
                    if (live && current) setTeacherLink({ ...current, unreadFeedback: 0 });
                }
            } catch (e) { if (live) setError(e instanceof Error ? e.message : "Could not load messages."); }
        })();
        return () => { live = false; };
    }, [linkId]);

    if (!link) return null;
    const send = async () => {
        const body = reply.trim();
        if (!body) return;
        setBusy(true); setError(null);
        try { const { message } = await studentApi.reply(body); setMessages(m => [...(m ?? []), message]); setReply(""); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not send your reply."); }
        finally { setBusy(false); }
    };

    return (
        <Card className="cls-card"><Card.Content>
            <h2 className="cls-h2"><MessageSquare size={20} aria-hidden="true" /> Messages from {link.teacherName}
                {unread > 0 && <Chip size="sm" variant="soft" color="accent"><Chip.Label>{unread} new</Chip.Label></Chip>}
            </h2>
            {messages === null && !error && <div className="cls-skel" role="status" aria-live="polite" aria-label="Loading messages"><Skeleton className="cls-skel-line" /><Skeleton className="cls-skel-line" /></div>}
            {messages?.length === 0 && <p className="cls-note">No messages yet. Feedback from your teacher shows up here.</p>}
            {!!messages?.length && (
                <ul className="cls-thread" aria-label="Messages">
                    {messages.map(m => (
                        <li key={m.id} className="cls-msg" data-author={m.author}>
                            <span className="cls-msg-meta">{m.author === "teacher" ? link.teacherName : "You"} · {when(m.createdAt)}</span>
                            <span className="cls-msg-body">{m.body}</span>
                        </li>
                    ))}
                </ul>
            )}
            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            {link.status === "active" && (
                <form className="cls-reply" onSubmit={e => { e.preventDefault(); void send(); }}>
                    <TextField className="cls-reply-field" value={reply} onChange={setReply}>
                        <Label>Reply to your teacher</Label>
                        <Input placeholder="Thanks, I'll try that" maxLength={TEACHER_LIMITS.feedbackMax} autoComplete="off" />
                    </TextField>
                    <KeyButton type="submit" variant="primary" isDisabled={busy || !reply.trim()}><Send size={14} aria-hidden="true" /> {busy ? "Sending…" : "Send"}</KeyButton>
                </form>
            )}
        </Card.Content></Card>
    );
}
