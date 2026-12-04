import { useCallback, useEffect, useState } from "react";
import { SelectField, FileKey } from "@/components/ui/Fields";
import { Card, Chip, Input, Label, ListBox, Select, TextField } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { FormTextField } from "@/components/ui/Form";
import { parseEmailImport } from "@/lib/emailImport";
import KeyButton from "@/components/ui/KeyButton";
import "@/styles/ui.css";
import "@/styles/email.css";

const TOKEN_KEY = "nt-email-token";
const SENDERS = ["vivekgupta@ninjatype.com", "vivek@ninjatype.com"];
const CUSTOM = "__custom";

interface Draft { key: number; sender: string; custom: string; fromName: string; to: string; bcc: string; replyTo: string; subject: string; body: string; format: "text" | "html"; scheduledAt: string }
interface Item { id: string; from_addr: string; to_addr: string[]; subject: string; scheduled_at: number | null; status: string; error: string | null; created_at: number }

const SAMPLE = `[
  {
    "from": "vivek@ninjatype.com",
    "to": ["client@example.com"],
    "subject": "Hello",
    "body": "Thanks for your order.",
    "scheduledAt": "2026-12-01T10:00:00Z"
  }
]`;

let counter = 0;
const blank = (): Draft => ({ key: ++counter, sender: SENDERS[0], custom: "", fromName: "", to: "", bcc: "", replyTo: "", subject: "", body: "", format: "text", scheduledAt: "" });
const tone = (s: string) => s === "sent" ? "success" : s === "failed" ? "danger" : s === "scheduled" ? "accent" : s === "pending" ? "warning" : "default";
const fmt = (ms: number | null) => ms ? new Date(ms).toLocaleString() : "Now";

async function api<T>(token: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`/api/email/${path}/`, { method: body === undefined ? "GET" : "POST", headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => ({})) as T & { error?: string };
    if (!res.ok) throw new Error(res.status === 401 ? "Wrong access token." : data.error ?? `Request failed (${res.status})`);
    return data;
}

export default function EmailPanel() {
    const [token, setToken] = useState<string | null>(null);
    const [input, setInput] = useState("");
    const [drafts, setDrafts] = useState<Draft[]>([blank()]);
    const [items, setItems] = useState<Item[]>([]);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [importText, setImportText] = useState("");

    const load = useCallback(async (t: string) => {
        try { setItems((await api<{ emails: Item[] }>(t, "list")).emails); }
        catch (e) { setMsg({ ok: false, text: (e as Error).message }); if ((e as Error).message.startsWith("Wrong")) { sessionStorage.removeItem(TOKEN_KEY); setToken(null); } }
    }, []);
    useEffect(() => { const t = sessionStorage.getItem(TOKEN_KEY); if (t) { setToken(t); void load(t); } }, [load]);

    const patch = (key: number, p: Partial<Draft>) => setDrafts(d => d.map(x => x.key === key ? { ...x, ...p } : x));

    function applyImport(text: string) {
        const r = parseEmailImport(text);
        if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
        setDrafts(r.drafts.map(d => {
            const from = d.from.toLowerCase();
            const known = SENDERS.includes(from);
            return { ...blank(), ...d, sender: known ? from : CUSTOM, custom: known ? "" : from.replace(/@ninjatype\.com$/, "") };
        }));
        setImportOpen(false); setImportText("");
        setMsg({ ok: true, text: `Imported ${r.drafts.length} email${r.drafts.length === 1 ? "" : "s"}. Review, then send.` });
    }

    async function signIn(e: React.FormEvent) {
        e.preventDefault(); setBusy(true); setMsg(null);
        try { await api(input.trim(), "list"); sessionStorage.setItem(TOKEN_KEY, input.trim()); setToken(input.trim()); setInput(""); await load(input.trim()); }
        catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
        setBusy(false);
    }

    async function send(e: React.FormEvent) {
        e.preventDefault(); if (!token) return; setBusy(true); setMsg(null);
        try {
            const emails = drafts.map(d => ({ from: d.sender === CUSTOM ? `${d.custom.trim()}@ninjatype.com` : d.sender, fromName: d.fromName, to: d.to, bcc: d.bcc, replyTo: d.replyTo, subject: d.subject, body: d.body, format: d.format, scheduledAt: d.scheduledAt ? new Date(d.scheduledAt).toISOString() : undefined }));
            const { results } = await api<{ results: { status: string; error?: string }[] }>(token, "send", { emails });
            const failed = results.filter(r => r.status === "failed").length;
            setMsg({ ok: !failed, text: `${results.length - failed} of ${results.length} accepted${failed ? `, ${failed} failed: ${results.map((r, i) => r.error ? `#${i + 1} ${r.error}` : "").filter(Boolean).join("; ")}` : ""}.` });
            if (!failed) setDrafts([blank()]);
            await load(token);
        } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
        setBusy(false);
    }

    async function cancel(id: string) {
        if (!token) return;
        try { await api(token, "cancel", { id }); } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
        await load(token);
    }

    if (!token) return (
        <Card className="em-card"><form onSubmit={signIn} className="em-form">
            <h2>Access token</h2>
            <FormTextField name="token" label="Token" type="password" autoComplete="current-password" value={input} onChange={setInput} isRequired />
            {msg && <Notice tone="danger" role="alert">{msg.text}</Notice>}
            <KeyButton variant="primary" type="submit" isDisabled={busy}>Unlock</KeyButton>
        </form></Card>
    );

    return (
        <div className="em-stack">
            <Card className="em-card"><div className="em-form">
                <div className="em-row"><h2>Import from JSON</h2><KeyButton size="sm" onPress={() => setImportOpen(o => !o)}>{importOpen ? "Close" : "Import JSON"}</KeyButton></div>
                {importOpen && <>
                    <p className="em-note">An array of emails, or {`{ "emails": [...] }`}. Fields: from, to (string or array), subject, body, and optionally fromName, bcc, replyTo, format ("text" or "html"), scheduledAt (ISO 8601). Replaces the emails below.</p>
                    <FormTextField name="json" label="JSON" multiline rows={10} className="em-mono" value={importText} onChange={setImportText} placeholder={SAMPLE} />
                    <div className="em-row">
                        <FileKey accept={["application/json", ".json"]} onSelect={async ([f]) => { if (f) setImportText(await f.text()); }}>Upload a .json file</FileKey>
                        <KeyButton variant="primary" onPress={() => applyImport(importText)} isDisabled={!importText.trim()}>Load emails</KeyButton>
                    </div>
                </>}
            </div></Card>
            <form onSubmit={send} className="em-stack">
                {drafts.map((d, i) => (
                    <Card key={d.key} className="em-card"><div className="em-form">
                        <div className="em-row"><h2>Email {i + 1}</h2>
                            {drafts.length > 1 && <KeyButton size="sm" variant="ghost" onPress={() => setDrafts(x => x.filter(y => y.key !== d.key))}>Remove</KeyButton>}</div>
                        <div className="em-grid">
                            <SelectField label="From" value={d.sender} onChange={v => patch(d.key, { sender: v })} options={[...SENDERS.map((x): [string, string] => [x, x]), [CUSTOM, "Custom @ninjatype.com…"]]} />
                            {d.sender === CUSTOM && <FormTextField name={`custom-${d.key}`} label="Custom name (before @ninjatype.com)" value={d.custom} onChange={v => patch(d.key, { custom: v })} placeholder="support" isRequired />}
                            <FormTextField name={`fromName-${d.key}`} label="Display name (optional)" value={d.fromName} onChange={v => patch(d.key, { fromName: v })} maxLength={80} />
                            <FormTextField name={`replyTo-${d.key}`} label="Reply-to (optional)" type="email" value={d.replyTo} onChange={v => patch(d.key, { replyTo: v })} />
                        </div>
                        <FormTextField name={`to-${d.key}`} label="To (comma or space separated, max 50)" value={d.to} onChange={v => patch(d.key, { to: v })} isRequired />
                        <FormTextField name={`bcc-${d.key}`} label="Bcc (optional, counts toward the 50 limit)" value={d.bcc} onChange={v => patch(d.key, { bcc: v })} />
                        <FormTextField name={`subject-${d.key}`} label="Subject" value={d.subject} onChange={v => patch(d.key, { subject: v })} maxLength={300} isRequired />
                        <FormTextField name={`body-${d.key}`} label="Body" multiline rows={8} value={d.body} onChange={v => patch(d.key, { body: v })} isRequired />
                        <div className="em-grid">
                            <SelectField label="Format" value={d.format} onChange={v => patch(d.key, { format: v as "text" | "html" })} options={[["text", "Plain text"], ["html", "HTML"]]} />
                            <TextField value={d.scheduledAt} onChange={v => patch(d.key, { scheduledAt: v })}><Label>Schedule (your local time; empty = send now)</Label><Input type="datetime-local" /></TextField>
                        </div>
                    </div></Card>
                ))}
                {msg && <Notice tone={msg.ok ? "success" : "danger"} role={msg.ok ? "status" : "alert"}>{msg.text}</Notice>}
                <div className="em-row">
                    <KeyButton onPress={() => setDrafts(d => [...d, blank()])} isDisabled={drafts.length >= 100}>+ Add another email</KeyButton>
                    <KeyButton variant="primary" type="submit" isDisabled={busy}>{busy ? "Sending…" : drafts.length > 1 ? `Send ${drafts.length} emails` : "Send"}</KeyButton>
                </div>
            </form>

            <Card className="em-card"><div className="em-form">
                <div className="em-row"><h2>Recent emails</h2><KeyButton size="sm" onPress={() => token && void load(token)}>Refresh</KeyButton></div>
                {!items.length && <p className="em-note">Nothing sent yet.</p>}
                <ul className="em-list">{items.map(m => (
                    <li key={m.id} className="em-item">
                        <div className="em-item-main"><strong>{m.subject}</strong><span className="em-note">{m.from_addr} → {m.to_addr.join(", ")}</span>
                            <span className="em-note">{fmt(m.scheduled_at ?? m.created_at)}{m.error ? ` · ${m.error}` : ""}</span></div>
                        <Chip size="sm" variant="soft" color={tone(m.status)}>{m.status}</Chip>
                        {m.status === "scheduled" && <KeyButton size="sm" variant="danger" onPress={() => void cancel(m.id)}>Cancel</KeyButton>}
                    </li>))}</ul>
            </div></Card>
            <KeyButton size="sm" variant="ghost" onPress={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); }}>Lock</KeyButton>
        </div>
    );
}
