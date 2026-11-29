import { useMemo, useState } from "react";
import { Card, ToggleButton, ToggleButtonGroup } from "@heroui/react";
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

function Field({ id, label, optional, error, hint, children }: { id: string; label: string; optional?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="chl-field">
            <label htmlFor={id}>{label}{optional && <span className="chl-optional"> (optional)</span>}</label>
            {children}
            {hint && !error && <span className="chl-counter" id={`${id}-hint`}>{hint}</span>}
            {error && <p className="chl-error" id={`${id}-error`} role="alert">{error}</p>}
        </div>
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
    const err = (key: keyof DraftErrors) => ({ "aria-invalid": errors[key] ? true : undefined, "aria-describedby": errors[key] ? `chl-${key}-error` : undefined });

    return (
        <Card className="chl-form">
            <h2 className="chl-h2">{editing ? "Edit challenge" : "New challenge"}</h2>
            <Field id="chl-title" label="Title" error={errors.title}>
                <input id="chl-title" className="chl-input" value={draft.title} maxLength={TEACHER_LIMITS.challengeTitleMax} onChange={e => set("title", e.target.value)} {...err("title")} />
            </Field>
            <Field id="chl-instructions" label="Instructions" optional>
                <textarea id="chl-instructions" className="chl-textarea" style={{ minHeight: "5rem", fontFamily: "inherit" }} value={draft.instructions} onChange={e => set("instructions", e.target.value)} />
            </Field>

            <div className="chl-field">
                <span id="chl-kind-label" className="chl-note"><strong>What students type</strong></span>
                <ToggleButtonGroup className="key-group" selectionMode="single" disallowEmptySelection aria-labelledby="chl-kind-label"
                    selectedKeys={new Set([draft.kind])} onSelectionChange={keys => { const k = [...keys][0]; if (k) set("kind", k as ChallengeKind); }}>
                    {KINDS.map(k => <ToggleButton key={k.id} id={k.id} className="key-btn key-btn--ghost">{k.label}</ToggleButton>)}
                </ToggleButtonGroup>
            </div>

            {draft.kind === "text" && (
                <Field id="chl-text" label="Text to type" error={errors.text}>
                    <textarea id="chl-text" className="chl-textarea" value={draft.text} onChange={e => set("text", e.target.value)} {...err("text")} />
                    <span className="chl-counter" aria-live="polite">{textCheck.ok ? textCheck.text.length : cleaned.text.length} / {TEACHER_LIMITS.challengeTextMax} characters
                        {(cleaned.replaced > 0 || cleaned.removed > 0) && ` · ${cleaned.replaced} swapped for plain letters, ${cleaned.removed} removed`}</span>
                    {cleaned.text && <details><summary className="chl-note">Preview of what students will type</summary><p className="chl-preview-text">{cleaned.text.slice(0, TEACHER_LIMITS.challengeTextMax)}</p></details>}
                </Field>
            )}
            {draft.kind !== "text" && (
                <div className="chl-row">
                    <Field id="chl-dictionary" label="Word list">
                        <select id="chl-dictionary" className="chl-select" value={draft.dictionary} onChange={e => set("dictionary", e.target.value)}>
                            {Object.entries(WORD_TYPES).map(([id, w]) => <option key={id} value={id}>{w.label}</option>)}
                        </select>
                    </Field>
                    {draft.kind === "words" ? (
                        <Field id="chl-wordCount" label="Number of words" error={errors.wordCount} hint={`${MIN_WORDS} to ${MAX_WORDS}`}>
                            <input id="chl-wordCount" className="chl-input" inputMode="numeric" value={draft.wordCount} onChange={e => set("wordCount", e.target.value)} {...err("wordCount")} />
                        </Field>
                    ) : (
                        <Field id="chl-seconds" label="Seconds" error={errors.seconds} hint={`${MIN_SECONDS} to ${MAX_SECONDS}`}>
                            <input id="chl-seconds" className="chl-input" inputMode="numeric" value={draft.seconds} onChange={e => set("seconds", e.target.value)} {...err("seconds")} />
                        </Field>
                    )}
                </div>
            )}

            <div className="chl-row">
                <Field id="chl-targetWpm" label="Minimum WPM" optional error={errors.targetWpm}>
                    <input id="chl-targetWpm" className="chl-input" inputMode="numeric" value={draft.targetWpm} onChange={e => set("targetWpm", e.target.value)} {...err("targetWpm")} />
                </Field>
                <Field id="chl-targetAccuracy" label="Minimum accuracy %" optional error={errors.targetAccuracy}>
                    <input id="chl-targetAccuracy" className="chl-input" inputMode="numeric" value={draft.targetAccuracy} onChange={e => set("targetAccuracy", e.target.value)} {...err("targetAccuracy")} />
                </Field>
                <Field id="chl-due" label="Due date" optional>
                    <input id="chl-due" type="date" className="chl-input" value={draft.due} onChange={e => set("due", e.target.value)} />
                </Field>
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
                            <li key={s.linkId}><label className="chl-check"><input type="checkbox" checked={draft.targetLinkIds.includes(s.linkId)} onChange={() => toggleStudent(s.linkId)} />{s.displayName}</label></li>
                        ))}
                    </ul>
                ))}
                {errors.audience && <p className="chl-error" role="alert">{errors.audience}</p>}
            </fieldset>

            {preview && previewInput && (
                <ChallengeIntro label="Preview as student" challenge={{ ...previewInput, dueAt: previewInput.dueAt }} />
            )}
            {preview && !previewInput && <p className="chl-note">Fix the highlighted fields to preview.</p>}
            {apiError && <p className="chl-error" role="alert">{apiError}</p>}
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
