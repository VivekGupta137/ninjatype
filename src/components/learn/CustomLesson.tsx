import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import { Card, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { ArrowLeft, Check, LoaderCircle, MousePointer2, RotateCcw, Trash2 } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { ProBadge } from "@/components/ui/ProBadge";
import Paragraph from "@/components/keyboard/Paragraph";
import StarDisplay from "./StarDisplay";
import useFocus from "@/hooks/useFocus";
import { useLearnTypedText } from "@/hooks/useLearnTypedText";
import { $account, refreshAccount } from "@/store/account";
import { $learnKbState, $learnKbTypingState, $learnKbSentence, $learnCustom, $learnSessionResult, startLearnCustom } from "@/store/learnKeyboard";
import { $learnAccuracy, $learnRawWPM } from "@/store/learnAnalytics";
import { $customLessons, deleteCustomLesson, saveCustomLesson } from "@/store/customLessons";
import { weakFromLessons } from "@/lib/learn/weakFromLessons";
import { $learnProgress } from "@/store/learn";
import { loadWordPool } from "@/lib/learn/wordPool";
import { CUSTOM_KEY_ROWS, CUSTOM_LENGTHS, canStartKeys, canStartWords, parseCustomWords, type SavedCustomLesson } from "@/lib/learn/customLesson";
import { getStarTier } from "@/constants/badges";
import { KBSTATE, KBTYPINGSTATE } from "@/constants/keyboardState";
import "@/styles/ui.css";
import "@/styles/account.css";
import "@/styles/custom-lesson.css";

type Source = "keys" | "words";
const HOME = "asdfghjkl;".split(""), TOP = "qwertyuiop".split(""), BOTTOM = "zxcvbnm,./".split("");

function Practice({ onExit }: { onExit: () => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const { doFocus } = useFocus(inputRef, true, $learnKbState);
    const { typedText, handleInputChange } = useLearnTypedText({ focusKeyboard: doFocus });
    const spec = useStore($learnCustom);
    const sentence = useStore($learnKbSentence);
    const typingState = useStore($learnKbTypingState);
    const kbState = useStore($learnKbState);
    const result = useStore($learnSessionResult);
    const wpm = useStore($learnRawWPM);
    const accuracy = useStore($learnAccuracy);
    const complete = typingState === KBTYPINGSTATE.COMPLETED;
    const focused = kbState === KBSTATE.FOCUSSED;
    const started = typedText.length > 0;
    const again = async () => {
        if (!spec) return;
        const pool = spec.mode === "words" && !spec.words ? await loadWordPool("en") : null;
        startLearnCustom(spec, pool);
        doFocus();
    };
    if (!spec) return null;
    return (
        <div className="cl-practice">
            <header className="cl-head">
                <KeyButton variant="ghost" size="sm" onPress={onExit}><ArrowLeft size={15} aria-hidden="true" />Change lesson</KeyButton>
                <h1>{spec.title}</h1>
                <p className="acct-note">{spec.words ? "Your own words" : `Keys ${spec.keys.map(k => k.toUpperCase()).join(" ")}`} · {spec.length} words · {spec.mode === "words" && !spec.words ? "real words" : spec.words ? "word list" : "letter groups"}</p>
            </header>
            <section className="practice-session cl-session" aria-label="Typing exercise" data-complete={complete}>
                <div className="practice-session-toolbar">
                    <span className="learn-eyebrow">{complete ? "Session complete" : started ? "In your rhythm" : "Ready when you are"}</span>
                    <div className="practice-live-stats" aria-label="Session statistics"><span><strong>{started ? wpm : "—"}</strong> wpm</span><span><strong>{started ? `${accuracy}%` : "—"}</strong> accuracy</span></div>
                </div>
                <div className="practice-writing-area">
                    <div id="keyboard-container" data-kb-loaded={sentence ? 1 : 0}>
                        <div id="keyboard-wrapper" data-kb-focused={focused || complete ? 1 : 0}>
                            <input value={typedText} onChange={handleInputChange} onPaste={e => e.preventDefault()} onDrop={e => e.preventDefault()} ref={inputRef} type="text" id="kb-hidden-input" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={complete} aria-label={`${spec.title} typing practice`} />
                            {!complete && <div id="keyboard-overlay" data-kb-focused={focused ? 1 : 0}><MousePointer2 size={18} /><span>Click here to continue</span></div>}
                            <div id="keyboard" data-kb-focused={focused || complete ? 1 : 0}><Paragraph paragraphText={sentence} typedText={typedText} isActive={!complete} /></div>
                        </div>
                    </div>
                </div>
                <div className="practice-session-footer">
                    <p>{complete ? "Saved to your lesson history. Custom lessons never change your finger-lesson levels." : "Type the words above. Use space to move to the next word."}</p>
                    <KeyButton variant="ghost" size="sm" onPress={() => { void again(); }}><RotateCcw size={14} aria-hidden="true" />{complete ? "Go again" : "Restart"}</KeyButton>
                </div>
            </section>
            {complete && result && (
                <section className="practice-result" aria-live="polite">
                    <div><span className="practice-result-label"><Check size={14} />Practice saved</span><h2>{result.wpm} wpm at {result.accuracy}% accuracy</h2><StarDisplay stars={result.stars} tier={getStarTier(result.stars)} size={14} showCount /></div>
                    <div className="learn-completion-actions"><KeyButton variant="primary" onPress={() => { void again(); }}>Go again</KeyButton><KeyButton onPress={onExit}>Change lesson</KeyButton></div>
                </section>
            )}
        </div>
    );
}

function Setup({ onStart }: { onStart: () => void }) {
    const [source, setSource] = useState<Source>("keys");
    const [keys, setKeys] = useState<string[]>(HOME);
    const [raw, setRaw] = useState("");
    const [mode, setMode] = useState<"letters" | "words">("words");
    const [length, setLength] = useState<number>(20);
    const [title, setTitle] = useState("");
    const [note, setNote] = useState<string | null>(null);
    const saved = useStore($customLessons);
    const progress = useStore($learnProgress);
    const parsed = useMemo(() => parseCustomWords(raw), [raw]);
    const weakKeys = useMemo(() => [...new Set(weakFromLessons(progress).flatMap(item => item.keys.map(k => k.key)))], [progress]);
    const ready = source === "keys" ? canStartKeys(keys) : canStartWords(parsed.words);
    const spec = (): SavedCustomLesson | null => ready ? {
        id: "", title: title.trim() || (source === "keys" ? `Keys ${keys.join("").toUpperCase()}` : "My words"), keys: source === "keys" ? keys : [], words: source === "words" ? parsed.words : null, mode: source === "keys" ? mode : "letters", length,
    } : null;
    const run = async (lesson: Omit<SavedCustomLesson, "id">) => {
        const pool = lesson.mode === "words" && !lesson.words ? await loadWordPool("en") : null;
        startLearnCustom({ title: lesson.title, keys: lesson.keys, words: lesson.words, mode: lesson.mode, length: lesson.length }, pool);
        onStart();
    };
    const pick = (next: string[]) => setKeys(CUSTOM_KEY_ROWS.join("").split("").filter(k => next.includes(k)));
    return (
        <div className="cl-setup">
            <header className="cl-head"><h1>Custom lesson <ProBadge /></h1><p className="acct-note">Choose the keys or the words you want to practise. You earn stars and key feedback as usual; your finger-lesson levels are not affected.</p></header>
            <Card className="acct-card cl-card">
                <h2>What to practise</h2>
                <ToggleButtonGroup className="key-group" aria-label="Source" selectionMode="single" disallowEmptySelection selectedKeys={new Set([source])} onSelectionChange={k => { const v = Array.from(k)[0] as Source | undefined; if (v) setSource(v); }}>
                    <ToggleButton id="keys" className="key-btn key-btn--ghost">Keys</ToggleButton>
                    <ToggleButton id="words" className="key-btn key-btn--ghost">My words</ToggleButton>
                </ToggleButtonGroup>
                {source === "keys" ? (
                    <>
                        <div className="cl-keys" role="group" aria-label="Keys to practise">
                            {CUSTOM_KEY_ROWS.map(row => <ToggleButtonGroup key={row} className="key-group cl-row" aria-label="Key row" selectionMode="multiple" selectedKeys={new Set(keys)} onSelectionChange={k => pick(Array.from(k) as string[])}>
                                {row.split("").map(key => <ToggleButton key={key} id={key} className="key-btn key-btn--ghost cl-key" aria-label={`Key ${key}`}>{key.toUpperCase()}</ToggleButton>)}
                            </ToggleButtonGroup>)}
                        </div>
                        <div className="cl-presets" role="group" aria-label="Key presets">
                            <KeyButton size="sm" variant="ghost" onPress={() => pick(HOME)}>Home row</KeyButton>
                            <KeyButton size="sm" variant="ghost" onPress={() => pick(TOP)}>Top row</KeyButton>
                            <KeyButton size="sm" variant="ghost" onPress={() => pick(BOTTOM)}>Bottom row</KeyButton>
                            <KeyButton size="sm" variant="ghost" isDisabled={!weakKeys.length} onPress={() => pick(weakKeys)}>My weak keys</KeyButton>
                        </div>
                        <p className="acct-note">{keys.length} {keys.length === 1 ? "key" : "keys"} selected{canStartKeys(keys) ? "." : ". Pick at least 2."}</p>
                        <h2>Drill style</h2>
                        <ToggleButtonGroup className="key-group" aria-label="Drill style" selectionMode="single" disallowEmptySelection selectedKeys={new Set([mode])} onSelectionChange={k => { const v = Array.from(k)[0] as "letters" | "words" | undefined; if (v) setMode(v); }}>
                            <ToggleButton id="words" className="key-btn key-btn--ghost">Real words</ToggleButton>
                            <ToggleButton id="letters" className="key-btn key-btn--ghost">Letter groups</ToggleButton>
                        </ToggleButtonGroup>
                    </>
                ) : (
                    <>
                        <label className="cl-field"><span>Words to practise</span>
                            <textarea className="cl-textarea" rows={5} value={raw} onChange={e => setRaw(e.target.value)} placeholder="Paste or type words, for example names, terms or code keywords" spellCheck={false} />
                        </label>
                        <p className="acct-note" role="status">{parsed.words.length} unique {parsed.words.length === 1 ? "word" : "words"}{parsed.words.length < 3 ? ". Add at least 3." : "."}{parsed.dropped ? ` ${parsed.dropped} skipped (duplicates or very long).` : ""} Accents are converted to plain letters.</p>
                    </>
                )}
                <h2>Length</h2>
                <ToggleButtonGroup className="key-group" aria-label="Words per drill" selectionMode="single" disallowEmptySelection selectedKeys={new Set([String(length)])} onSelectionChange={k => { const v = Number(Array.from(k)[0]); if (v) setLength(v); }}>
                    {CUSTOM_LENGTHS.map(n => <ToggleButton key={n} id={String(n)} className="key-btn key-btn--ghost">{n} words</ToggleButton>)}
                </ToggleButtonGroup>
                <label className="cl-field"><span>Name (optional, used when you save it)</span>
                    <input className="cl-input" type="text" maxLength={60} value={title} onChange={e => setTitle(e.target.value)} />
                </label>
                <div className="acct-actions">
                    <KeyButton variant="primary" isDisabled={!ready} onPress={() => { const lesson = spec(); if (lesson) void run(lesson); }}>Start practice</KeyButton>
                    <KeyButton isDisabled={!ready} onPress={() => { const lesson = spec(); if (!lesson) return; const { id: _id, ...rest } = lesson; setNote(saveCustomLesson(rest) === "saved" ? "Saved on this device." : "You can keep 20 custom lessons. Delete one first."); }}>Save lesson</KeyButton>
                </div>
                {note && <p className="acct-note" role="status">{note}</p>}
            </Card>
            <section className="cl-saved" aria-labelledby="cl-saved-title">
                <h2 id="cl-saved-title">Saved lessons</h2>
                {saved.length ? <ul className="cl-saved-list">{saved.map(lesson => (
                    <li key={lesson.id}>
                        <span><strong>{lesson.title}</strong><small>{lesson.words ? `${lesson.words.length} words` : `Keys ${lesson.keys.join("").toUpperCase()}`} · {lesson.length} words per drill</small></span>
                        <span className="cl-saved-actions"><KeyButton size="sm" onPress={() => { void run(lesson); }}>Start</KeyButton><KeyButton size="sm" variant="ghost" isIconOnly aria-label={`Delete ${lesson.title}`} onPress={() => deleteCustomLesson(lesson.id)}><Trash2 size={14} aria-hidden="true" /></KeyButton></span>
                    </li>))}</ul> : <p className="acct-note">Nothing saved yet. Saved lessons stay on this device.</p>}
            </section>
        </div>
    );
}

/** Pro: practise the keys or words you choose. */
export default function CustomLesson() {
    const account = useStore($account);
    const custom = useStore($learnCustom);
    const [running, setRunning] = useState(false);
    useEffect(() => { void refreshAccount(); }, []);
    if (account.status === "loading") return <p className="trn-status"><LoaderCircle className="acct-spin" size={16} aria-hidden="true" /> Loading…</p>;
    if (account.status === "error") return (
        <Card className="acct-card"><h2>Could not load your account</h2><p className="acct-note" role="alert">{account.message}</p><div className="acct-actions"><KeyButton onPress={() => { $account.set({ status: "loading" }); void refreshAccount(); }}>Try again</KeyButton></div></Card>
    );
    if (account.status !== "in" || !account.pro) return (
        <Card className="acct-card cl-gate">
            <div className="acct-head"><h2>Custom lessons are a Pro feature</h2><ProBadge /></div>
            <p className="acct-note">Practise exactly the keys or words you choose, with stars and key feedback. All finger lessons stay free.</p>
            <div className="acct-actions"><KeyLink href="/pro/" variant="primary">See NinjaType Pro</KeyLink><KeyLink href="/learn/">Back to lessons</KeyLink></div>
        </Card>
    );
    return running && custom ? <Practice onExit={() => { $learnCustom.set(null); setRunning(false); }} /> : <Setup onStart={() => setRunning(true)} />;
}
