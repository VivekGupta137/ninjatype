import { useId, useMemo, useState } from "react";
import { Accordion, Input, Label, TextArea, TextField } from "@heroui/react";
import { ArrowLeft, ChevronDown, Save } from "lucide-react";
import Notice from "@/components/ui/Notice";
import KeyButton from "@/components/ui/KeyButton";
import { MAX_MATERIAL_CHARS, MAX_TITLE_CHARS, checkDraft, countWords, defaultTitle, type Material } from "@/lib/customMaterial";
import type { SaveError } from "@/store/customMaterial";

const MESSAGES: Record<SaveError, string> = {
    empty: "Paste some text first.",
    "too-long": `That text is longer than ${MAX_MATERIAL_CHARS.toLocaleString("en")} characters. Split it into smaller parts.`,
    limit: "Your library is full. Your saved items are still available; remove one before adding another.",
    storage: "Your browser could not store this (storage may be full or blocked). Delete some material and try again.",
    missing: "This item no longer exists.",
};

type Props = {
    material?: Material;
    onSave: (draft: { id?: string; title: string; text: string }) => SaveError | null;
    onCancel: () => void;
};

export default function MaterialEditor({ material, onSave, onCancel }: Props) {
    const id = useId();
    const [title, setTitle] = useState(material?.title ?? "");
    const [text, setText] = useState(material?.text ?? "");
    const [error, setError] = useState<SaveError | null>(null);
    const check = useMemo(() => checkDraft(text), [text]);
    const { replaced, removed } = check.clean;
    const cleaned = check.clean.text;
    const canSave = check.ok;

    const submit = () => {
        const result = onSave({ id: material?.id, title, text });
        if (result) setError(result);
    };

    return (
        <section className="mm-view" aria-labelledby={`${id}-h`}>
            <header className="mm-head">
                <div>
                    <h2 id={`${id}-h`} className="mm-title">{material ? "Edit material" : "Add material"}</h2>
                    <p className="mm-sub">Stored only in this browser. Text is converted to plain characters your keyboard can type.</p>
                </div>
                <KeyButton variant="ghost" onPress={onCancel}><ArrowLeft size={16} aria-hidden="true" />Back</KeyButton>
            </header>

            <form className="mm-form" onSubmit={event => { event.preventDefault(); submit(); }}>
                <TextField className="mm-field" value={title} onChange={value => { setTitle(value); setError(null); }}>
                    <Label>Title <span className="mm-optional">(optional)</span></Label>
                    <Input maxLength={MAX_TITLE_CHARS} autoComplete="off" placeholder={cleaned ? defaultTitle(cleaned) : "e.g. Contract law, clause 4"} />
                </TextField>
                <TextField className="mm-field" value={text} onChange={value => { setText(value); setError(null); }} autoFocus={!material} isInvalid={!check.ok && check.error === "too-long"}>
                    <Label>Text to practise</Label>
                    <TextArea className="mm-textarea" spellCheck={false} rows={14} placeholder="Paste or type your text here" aria-describedby={`${id}-stats`} />
                    <p id={`${id}-stats`} className="mm-stats">
                        {countWords(cleaned).toLocaleString("en")} words · {cleaned.length.toLocaleString("en")} / {MAX_MATERIAL_CHARS.toLocaleString("en")} characters
                        {replaced > 0 && <> · {replaced} converted to plain characters</>}
                        {removed > 0 && <> · {removed} unsupported removed</>}
                    </p>
                    {!check.ok && check.error === "too-long" && <Notice tone="danger" role="alert">{MESSAGES["too-long"]}</Notice>}
                </TextField>

                {cleaned && (replaced > 0 || removed > 0) && (
                    <Accordion className="mm-preview">
                        <Accordion.Item id="preview">
                            <Accordion.Heading><Accordion.Trigger>Preview what you will type<Accordion.Indicator><ChevronDown /></Accordion.Indicator></Accordion.Trigger></Accordion.Heading>
                            <Accordion.Panel><Accordion.Body><p className="mm-preview-text">{cleaned.length > 800 ? `${cleaned.slice(0, 800)}...` : cleaned}</p></Accordion.Body></Accordion.Panel>
                        </Accordion.Item>
                    </Accordion>
                )}

                {error && <Notice tone="danger" role="alert">{MESSAGES[error]}</Notice>}
                <div className="mm-actions">
                    <KeyButton type="submit" variant="primary" isDisabled={!canSave}><Save size={16} aria-hidden="true" />Save material</KeyButton>
                    <KeyButton variant="ghost" onPress={onCancel}>Cancel</KeyButton>
                </div>
            </form>
        </section>
    );
}
