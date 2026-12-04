import { useMemo, useState } from "react";
import { Card, Checkbox, Description, FieldError, Input, Label, ListBox, Select, TextArea, TextField, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { FaqList } from "@/components/ui/Faq";
import KeyButton from "@/components/ui/KeyButton";
import ChallengeIntro from "@/components/classroom/challengeIntro";
import { checkDraft } from "@/lib/customMaterial";
import { WORD_TYPES } from "@/constants/wordTypes";
import { MAX_SECONDS, MAX_WORDS, MIN_SECONDS, MIN_WORDS, validateDraft, type ChallengeDraft, type DraftErrors } from "@/lib/teacher/challengeRun";
import { TEACHER_LIMITS, type ChallengeInput, type ChallengeKind, type RosterEntry } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-challenges.css";

type Props = {
    initial: ChallengeDraft;
    /** Existing challenge being edited (null when creating). */
    editing: { status: "draft" | "active" | "closed" } | null;
    roster: RosterEntry[];
    onSave: (input: ChallengeInput) => Promise<string | null>;
    onCancel: () => void;
};

const KINDS: { id: ChallengeKind; label: string }[] = [{ id: "text", label: "Exact text" }, { id: "words", label: "Random words" }, { id: "time", label: "Timed" }];

type FieldProps = { label: string; value: string; onChange: (v: string) => void; optional?: boolean; error?: string; hint?: string; type?: "text" | "date"; inputMode?: "numeric"; maxLength?: number; multiline?: boolean; rows?: number; className?: string; children?: React.ReactNode };

/** Labelled HeroUI text field with hint and inline error (replaces hand-built label + input pairs). */
function Field({ label, value, onChange, optional, error, hint, type = "text", inputMode, maxLength, multiline, rows, className, children }: FieldProps) {
    return (
        <TextField className={["chl-field", className].filter(Boolean).join(" ")} value={value} onChange={onChange} type={type} inputMode={inputMode} isInvalid={!!error} validationBehavior="aria">
            <Label>{label}{optional && <span className="chl-optional"> (optional)</span>}</Label>
            {multiline ? <TextArea rows={rows} maxLength={maxLength} /> : <Input maxLength={maxLength} />}
            {hint && !error && <Description className="chl-counter">{hint}</Description>}
            <FieldError>{error}</FieldError>
            {children}
        </TextField>
    );
}

/** Create/edit form for a challenge. Validation lives in lib/teacher/challengeRun.ts. */
export default function ChallengeBuilder({ initial, editing, roster, onSave, onCancel }: Props) {
    const [draft, setDraft] = useState<ChallengeDraft>(initial);
    const [errors, setErrors] = useState<DraftErrors>({});
    const [saving, setSaving] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);
    const [preview, setPreview] = useState(false);
    const set = <K extends keyof ChallengeDraft>(key: K, value: ChallengeDraft[K]) => setDraft(d => ({ ...d, [key]: value }));
    const students = useMemo(() => roster.filter(s => s.status === "active"), [roster]);
    const textCheck = useMemo(() => checkDraft(draft.text), [draft.text]);
    const cleaned = textCheck.clean;
    const isLive = editing?.status === "active";

    const submit = async (status: "draft" | "active") => {
        const { input, errors: found } = validateDraft(draft, status);
        setErrors(found);
        setApiError(null);
        if (!input) return;
        setSaving(true);
        const message = await onSave(input);
        setSaving(false);
        if (message) setApiError(message);
    };
    const toggleStudent = (id: string) => set("targetLinkIds", draft.targetLinkIds.includes(id) ? draft.targetLinkIds.filter(x => x !== id) : [...draft.targetLinkIds, id]);
    const previewInput = validateDraft(draft, "draft").input;

    return (
        <Card className="chl-form">
            <h2 className="chl-h2">{editing ? "Edit challenge" : "New challenge"}</h2>
            <Field label="Title" value={draft.title} onChange={v => set("title", v)} maxLength={TEACHER_LIMITS.challengeTitleMax} error={errors.title} />
            <Field label="Instructions" optional multiline rows={3} value={draft.instructions} onChange={v => set("instructions", v)} />

            <div className="chl-field">
                <span id="chl-kind-label" className="chl-note"><strong>What students type</strong></span>
                <ToggleButtonGroup className="key-group" selectionMode="single" disallowEmptySelection aria-labelledby="chl-kind-label"
                    selectedKeys={new Set([draft.kind])} onSelectionChange={keys => { const k = [...keys][0]; if (k) set("kind", k as ChallengeKind); }}>
                    {KINDS.map(k => <ToggleButton key={k.id} id={k.id} className="key-btn key-btn--ghost">{k.label}</ToggleButton>)}
                </ToggleButtonGroup>
            </div>

            {draft.kind === "text" && (
                <Field label="Text to type" multiline rows={6} className="chl-field--mono" value={draft.text} onChange={v => set("text", v)} error={errors.text}
                    hint={`${textCheck.ok ? textCheck.text.length : cleaned.text.length} / ${TEACHER_LIMITS.challengeTextMax} characters${cleaned.replaced > 0 || cleaned.removed > 0 ? ` · ${cleaned.replaced} swapped for plain letters, ${cleaned.removed} removed` : ""}`}>
                    {cleaned.text && <FaqList variant="outline" faqs={[{ question: "Preview of what students will type", answer: cleaned.text.slice(0, TEACHER_LIMITS.challengeTextMax) }]} />}
                </Field>
            )}
            {draft.kind !== "text" && (
                <div className="chl-row">
                    <Select className="chl-field" value={draft.dictionary} onChange={v => set("dictionary", String(v ?? draft.dictionary))}>
                        <Label>Word list</Label>
                        <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
                        <Select.Popover><ListBox>
                            {Object.entries(WORD_TYPES).map(([id, w]) => <ListBox.Item id={id} key={id} textValue={w.label}><Label>{w.label}</Label></ListBox.Item>)}
                        </ListBox></Select.Popover>
                    </Select>
                    {draft.kind === "words" ? (
                        <Field label="Number of words" inputMode="numeric" value={draft.wordCount} onChange={v => set("wordCount", v)} error={errors.wordCount} hint={`${MIN_WORDS} to ${MAX_WORDS}`} />
                    ) : (
                        <Field label="Seconds" inputMode="numeric" value={draft.seconds} onChange={v => set("seconds", v)} error={errors.seconds} hint={`${MIN_SECONDS} to ${MAX_SECONDS}`} />
                    )}
                </div>
            )}

            <div className="chl-row">
                <Field label="Minimum WPM" optional inputMode="numeric" value={draft.targetWpm} onChange={v => set("targetWpm", v)} error={errors.targetWpm} />
                <Field label="Minimum accuracy %" optional inputMode="numeric" value={draft.targetAccuracy} onChange={v => set("targetAccuracy", v)} error={errors.targetAccuracy} />
                <Field label="Due date" optional type="date" value={draft.due} onChange={v => set("due", v)} />
            </div>

            <fieldset className="chl-field">
                <legend>Who gets it</legend>
                <ToggleButtonGroup className="key-group" selectionMode="single" disallowEmptySelection aria-label="Audience"
                    selectedKeys={new Set([draft.audience])} onSelectionChange={keys => { const k = [...keys][0]; if (k) set("audience", k as "all" | "selected"); }}>
                    <ToggleButton id="all" className="key-btn key-btn--ghost">All students</ToggleButton>
                    <ToggleButton id="selected" className="key-btn key-btn--ghost">Selected students</ToggleButton>
                </ToggleButtonGroup>
                {draft.audience === "selected" && (students.length === 0 ? <p className="chl-note">No active students yet.</p> : (
                    <ul className="chl-students">
                        {students.map(s => (
                            <li key={s.linkId}><Checkbox isSelected={draft.targetLinkIds.includes(s.linkId)} onChange={() => toggleStudent(s.linkId)}><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control><Checkbox.Content><Label>{s.displayName}</Label></Checkbox.Content></Checkbox></li>
                        ))}
                    </ul>
                ))}
                {errors.audience && <Notice tone="danger" role="alert">{errors.audience}</Notice>}
            </fieldset>

            {preview && previewInput && (
                <ChallengeIntro label="Preview as student" challenge={{ ...previewInput, dueAt: previewInput.dueAt }} />
            )}
            {preview && !previewInput && <Notice tone="warning">Fix the highlighted fields to preview.</Notice>}
            {apiError && <Notice tone="danger" role="alert">{apiError}</Notice>}
            <div className="chl-actions">
                {isLive ? (
                    <KeyButton variant="primary" isDisabled={saving} onPress={() => void submit("active")}>Save changes</KeyButton>
                ) : (<>
                    <KeyButton variant="primary" isDisabled={saving} onPress={() => void submit("active")}>Publish</KeyButton>
                    <KeyButton variant="secondary" isDisabled={saving} onPress={() => void submit("draft")}>Save draft</KeyButton>
                </>)}
                <KeyButton variant="ghost" onPress={() => { setErrors(validateDraft(draft, "draft").errors); setPreview(p => !p); }}>{preview ? "Hide preview" : "Preview as student"}</KeyButton>
                <KeyButton variant="ghost" onPress={onCancel}>Cancel</KeyButton>
            </div>
        </Card>
    );
}
