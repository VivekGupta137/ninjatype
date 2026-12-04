import { useState } from "react";
import { Card, Label, TextArea, TextField } from "@heroui/react";
import { FileKey, PasswordField, SelectField } from "./Fields";
import { CardHeading, KeyProgress, LoadingRow, PROGRESS_TONES } from "./Feedback";
import { variantLabel } from "./showcaseLabels";
import PageHeader from "./PageHeader";
import KeyLink from "./KeyLink";
import { Chip } from "@heroui/react";
import { CaseSensitive, Clock4, GraduationCap, Quote, ShieldCheck } from "lucide-react";
import { ProBadge } from "./ProBadge";
import PassageAccordion from "./PassageAccordion";
import "@/styles/ui.css";

export function SelectFieldDemo() {
    const [value, setValue] = useState("text");
    return <SelectField label="Format" value={value} onChange={setValue} options={[["text", "Plain text"], ["html", "HTML"], ["md", "Markdown"]]} />;
}

export function SelectFieldRichDemo() {
    const [value, setValue] = useState("time");
    return (
        <SelectField label="Test mode" value={value} onChange={setValue} options={[
            { id: "time", label: "Time", icon: <Clock4 /> },
            { id: "words", label: "Words", icon: <CaseSensitive /> },
            { id: "quotes", label: "Quotes", icon: <Quote /> },
            { id: "strict", label: "Strict", icon: <ShieldCheck />, end: <ProBadge />, textValue: "Strict (Pro)" },
        ]} />
    );
}

export function PasswordFieldDemo() {
    const [value, setValue] = useState("");
    return <PasswordField value={value} onChange={setValue} autoComplete="new-password" placeholder="At least 10 characters" description="Use 10+ characters." />;
}

export function TextAreaDemo() {
    const [value, setValue] = useState("");
    return (
        <TextField value={value} onChange={setValue}>
            <Label>Your own text</Label>
            <TextArea rows={4} placeholder="Paste a passage to practise…" />
        </TextField>
    );
}

export function FileKeyDemo() {
    const [name, setName] = useState<string | null>(null);
    return (
        <div className="cmp-row">
            <FileKey accept={["application/json", ".json"]} onSelect={([f]) => setName(f?.name ?? null)}>Upload a .json file</FileKey>
            <span className="cmp-text" role="status">{name ?? "No file chosen"}</span>
        </div>
    );
}

export function LoadingRowDemo() {
    return <div className="cmp-stack"><LoadingRow>Loading your training…</LoadingRow><LoadingRow size="md">Syncing history…</LoadingRow></div>;
}

export function KeyProgressDemo() {
    return (
        <div className="cmp-stack">
            {PROGRESS_TONES.map((tone, i) => <KeyProgress key={tone} tone={tone} label={variantLabel(tone, "")} value={[45, 100, 60, 25][i]} showLabel />)}
        </div>
    );
}

export function CardHeadingDemo() {
    return (
        <Card><Card.Header><CardHeading>Lobby readiness</CardHeading><Card.Description>Renders an h2 (HeroUI's Card.Title is an h3).</Card.Description></Card.Header></Card>
    );
}

export function PassageAccordionDemo() {
    return <PassageAccordion title="View passage">The quick brown fox jumps over the lazy dog while the ninja practises touch typing every single day.</PassageAccordion>;
}

export function PageHeaderDemo() {
    return (
        <div className="cmp-stack">
            <PageHeader as="h2" eyebrow={<><GraduationCap size={14} aria-hidden="true" /> A little practice, a lasting skill</>} title="Learn touch typing"
                lede="Learn touch typing one finger at a time. Level 1 is open to everyone."
                actions={<><KeyLink variant="primary" href="/components/#layouts">Start lesson 1</KeyLink><KeyLink variant="ghost" href="/components/#layouts">How it works</KeyLink></>} />
            <PageHeader as="h2" eyebrow={<Chip size="sm" variant="soft" color="success">Live</Chip>} title="Typing race" lede="Race friends in real time."
                aside={<KeyProgress label="Levels mastered" value={40} tone="success" showLabel />} />
            <PageHeader as="h2" size="md" title="Quick typing race" />
        </div>
    );
}
