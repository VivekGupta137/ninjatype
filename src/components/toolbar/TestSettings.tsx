import { useId, useState, type ReactNode } from "react";
import { useStore } from "@nanostores/react";
import { FieldError, Input, Label, Modal, Switch, TextField, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { BookOpen, CaseSensitive, Clock4, Quote, SlidersHorizontal } from "lucide-react";
import { hasPassages } from "@/constants/passages";
import { $config, defaultConfig, type Config } from "@/store/config";
import { $kbTypingState } from "@/store/keyboard";
import { KBTYPINGSTATE } from "@/constants/keyboardState";
import { TEST_DURATIONS } from "@/constants/testDurations";
import { QUOTE_SETS } from "@/constants/quoteSets";
import { useEntitlement } from "@/hooks/useEntitlement";
import { tr, type LearnLocale } from "@/lib/appLocale";
import { effectiveChallenge, readChallengeNumber } from "@/lib/strictPractice";
import KeyButton from "@/components/ui/KeyButton";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import "@/styles/ui.css";

type Mode = Config["mode"];
const CUSTOM = "custom";
const WORD_COUNTS = ["10", "25", "50", "100", "150"];
const ACCURACY_PRESETS = ["90", "95", "98", "100"];
const LIMITS = { time: 3600, words: 1000 } as const;

type Draft = {
    mode: Mode; countdownTime: string; maxWordCount: string; quotes: Config["quotes"];
    lengthChoice: string; customLength: string;
    accuracyChoice: string; customAccuracy: string;
    stopOnError: boolean; noBackspace: boolean;
};

function draftFrom(config: Config, customAllowed: boolean): Draft {
    const custom = config.mode === "time" ? config.customSeconds : config.mode === "words" ? config.customWords : "";
    const preset = config.mode === "words" ? config.maxWordCount : config.countdownTime;
    // Locked (free) accounts see the defaults: saved Pro rules don't apply to them.
    const accuracy = customAllowed ? config.accuracyLock : "";
    return {
        mode: config.mode, countdownTime: config.countdownTime, maxWordCount: config.maxWordCount, quotes: config.quotes,
        lengthChoice: customAllowed && custom ? CUSTOM : preset, customLength: custom,
        accuracyChoice: !accuracy ? "off" : ACCURACY_PRESETS.includes(accuracy) ? accuracy : CUSTOM,
        customAccuracy: ACCURACY_PRESETS.includes(accuracy) ? "" : accuracy,
        stopOnError: customAllowed && config.stopOnError === "on", noBackspace: customAllowed && config.noBackspace === "on",
    };
}

/** Segmented keycaps (kit pattern) with optional trailing "Custom" key. */
function Choices({ label, value, options, onChange, isDisabled }: {
    label: string; value: string; options: Array<{ id: string; label: ReactNode; aria?: string }>; onChange: (id: string) => void; isDisabled?: boolean;
}) {
    return <ToggleButtonGroup className="key-group test-settings__choices" aria-label={label} selectionMode="single" disallowEmptySelection isDisabled={isDisabled}
        selectedKeys={new Set([value])} onSelectionChange={keys => { const id = Array.from(keys)[0]; if (id != null) onChange(String(id)); }}>
        {options.map(option => <ToggleButton key={option.id} id={option.id} aria-label={option.aria} className="key-btn key-btn--ghost test-settings__key">{option.label}</ToggleButton>)}
    </ToggleButtonGroup>;
}

/**
 * Settings key in the practice toolbar (icon only until a challenge or custom length is active) and the dialog holding
 * every test option: mode, length (presets + Pro custom), quote set and the Pro challenge rules.
 */
export default function TestSettings({ config, locale }: { config: Config | null; locale: LearnLocale }) {
    const access = useEntitlement("strictModes");
    const typing = useStore($kbTypingState) === KBTYPINGSTATE.TYPING;
    const [draft, setDraft] = useState<Draft | null>(null);
    const [errors, setErrors] = useState<{ accuracy?: string; length?: string }>({});
    const id = useId();
    if (!config) return null;

    const T = (en: string, de: string) => tr(locale, en, de);
    const challenges = access.enabled && !(access.pending && !access.pro);
    const canEdit = challenges && !access.locked;
    const active = effectiveChallenge(config, access.enabled && access.pro);
    const summary = [
        config.mode === "time" && active.seconds ? `${active.seconds}s` : "",
        config.mode === "words" && active.words ? `${active.words} ${T("words", "Wörter")}` : "",
        active.accuracy ? `≥${active.accuracy}%` : "",
        active.stopOnError ? T("Stop on mistake", "Stopp bei Fehler") : "",
        active.noBackspace ? T("No backspace", "Ohne Löschen") : "",
    ].filter(Boolean).join(" · ");
    const title = T("Test settings", "Test-Einstellungen");

    const open = () => { setErrors({}); setDraft(draftFrom(config, canEdit)); };
    const close = () => setDraft(null);
    const update = (patch: Partial<Draft>) => setDraft(d => (d ? { ...d, ...patch } : d));

    const apply = () => {
        if (!draft || typing) return;
        const lengthMode = draft.mode === "time" || draft.mode === "words";
        const customLength = lengthMode && canEdit && draft.lengthChoice === CUSTOM;
        const customAccuracy = canEdit && draft.accuracyChoice === CUSTOM;
        const max = draft.mode === "words" ? LIMITS.words : LIMITS.time;
        const problems = {
            ...(customLength && readChallengeNumber(draft.customLength.trim(), 5, max) === null ? { length: draft.mode === "time" ? T("Enter a whole number from 5 to 3600.", "Gib eine ganze Zahl von 5 bis 3600 ein.") : T("Enter a whole number from 5 to 1000.", "Gib eine ganze Zahl von 5 bis 1000 ein.") } : {}),
            ...(customAccuracy && readChallengeNumber(draft.customAccuracy.trim(), 1, 100) === null ? { accuracy: T("Enter a whole number from 1 to 100.", "Gib eine ganze Zahl von 1 bis 100 ein.") } : {}),
        };
        setErrors(problems);
        if (problems.length || problems.accuracy) return;
        const current = $config.get();
        const next: Config = { ...current, mode: draft.mode, quotes: draft.quotes };
        if (draft.mode === "time") {
            if (customLength) next.customSeconds = draft.customLength.trim();
            else { next.countdownTime = draft.lengthChoice; if (canEdit) next.customSeconds = ""; }
        } else if (draft.mode === "words") {
            if (customLength) next.customWords = draft.customLength.trim();
            else { next.maxWordCount = draft.lengthChoice; if (canEdit) next.customWords = ""; }
        }
        if (canEdit) {
            next.accuracyLock = draft.accuracyChoice === "off" ? "" : customAccuracy ? draft.customAccuracy.trim() : draft.accuracyChoice;
            next.stopOnError = draft.stopOnError ? "on" : "off";
            next.noBackspace = draft.noBackspace ? "on" : "off";
        }
        $config.set(next);
        close();
    };

    const resetDefaults = () => {
        if (!draft) return;
        setErrors({});
        update({
            countdownTime: defaultConfig.countdownTime, maxWordCount: defaultConfig.maxWordCount, quotes: defaultConfig.quotes,
            lengthChoice: draft.mode === "words" ? defaultConfig.maxWordCount : defaultConfig.countdownTime, customLength: "",
            accuracyChoice: "off", customAccuracy: "", stopOnError: false, noBackspace: false,
        });
    };

    const setMode = (mode: Mode) => draft && update({
        mode, customLength: "",
        lengthChoice: mode === "words" ? draft.maxWordCount : draft.countdownTime,
    });
    const customKey = { id: CUSTOM, label: T("Custom", "Eigene") };
    const lengthOptions = draft?.mode === "words"
        ? WORD_COUNTS.map(count => ({ id: count, label: count }))
        : TEST_DURATIONS.map(option => ({ id: option.label, label: option.label }));

    // Icon-only until hovered or focused (like the mode keys); stays expanded with a summary while a challenge is active.
    const trigger = <KeyButton size="sm" variant={summary ? "secondary" : "ghost"} isActive={!!summary}
        className="test-settings__trigger config-key" data-expanded={!!summary} aria-haspopup="dialog" aria-label={summary ? `${title}: ${summary}` : title} isDisabled={typing} onPress={open}>
        <SlidersHorizontal className="mode-icon" aria-hidden="true" />
        <span className="test-settings__summary">{summary || T("Settings", "Einstellungen")}</span>
    </KeyButton>;

    return <>
        {trigger}
        <Modal isOpen={!!draft} onOpenChange={value => { if (!value) close(); }}>
            <Modal.Backdrop>
                <Modal.Container>
                    <Modal.Dialog aria-labelledby={`${id}-title`} className="test-settings">
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Icon><SlidersHorizontal /></Modal.Icon>
                            <Modal.Heading id={`${id}-title`}>{title}</Modal.Heading>
                        </Modal.Header>
                        {draft && <Modal.Body>
                            <form id={`${id}-form`} noValidate className="test-settings__form" onSubmit={event => { event.preventDefault(); apply(); }}>
                                <section className="test-settings__section" aria-labelledby={`${id}-mode`}>
                                    <h3 id={`${id}-mode`}>{T("Mode", "Modus")}</h3>
                                    <Choices label={T("Test mode", "Testmodus")} value={draft.mode} onChange={value => setMode(value as Mode)} options={[
                                        { id: "time", label: <><Clock4 size={14} aria-hidden="true" />{T("Time", "Zeit")}</> },
                                        { id: "words", label: <><CaseSensitive size={14} aria-hidden="true" />{T("Words", "Wörter")}</> },
                                        { id: "quotes", label: <><Quote size={14} aria-hidden="true" />{T("Quotes", "Zitate")}</> },
                                        ...(hasPassages(locale) || draft.mode === "passages" ? [{ id: "passages", label: <><BookOpen size={14} aria-hidden="true" />{T("Passages", "Textauszüge")}</> }] : []),
                                    ]} />
                                </section>

                                {draft.mode === "passages" ? <section className="test-settings__section" aria-labelledby={`${id}-length`}>
                                    <h3 id={`${id}-length`}>{T("Classic books", "Klassiker")}</h3>
                                    <p className="test-settings__hint">{T("Type a passage of 40 to 150 words from a public-domain classic novel. Use the shuffle key in the toolbar for another passage.", "Tippe einen Auszug von 40 bis 150 Wörtern aus einem gemeinfreien Klassiker. Mit der Mischen-Taste in der Leiste bekommst du einen anderen Auszug.")}</p>
                                </section> : draft.mode === "quotes" ? <section className="test-settings__section" aria-labelledby={`${id}-length`}>
                                    <h3 id={`${id}-length`}>{T("Quote set", "Zitat-Auswahl")}</h3>
                                    <Choices label={T("Quote set", "Zitat-Auswahl")} value={draft.quotes} onChange={value => update({ quotes: value as Config["quotes"] })}
                                        options={QUOTE_SETS.map(set => ({ id: set.value, label: <>{set.icon}{tr(locale, set.en, set.de)}</> }))} />
                                </section> : <section className="test-settings__section" aria-labelledby={`${id}-length`}>
                                    <h3 id={`${id}-length`}>{draft.mode === "time" ? T("Duration", "Dauer") : T("Word count", "Wortanzahl")}</h3>
                                    <Choices label={draft.mode === "time" ? T("Test duration", "Testdauer") : T("Word count", "Wortanzahl")} value={draft.lengthChoice}
                                        onChange={value => { setErrors(e => ({ ...e, length: undefined })); update({ lengthChoice: value }); }}
                                        options={challenges ? [...lengthOptions, customKey] : lengthOptions} />
                                    {draft.lengthChoice === CUSTOM && (canEdit
                                        ? <TextField className="test-settings__custom" type="number" value={draft.customLength} onChange={value => update({ customLength: value })} isInvalid={!!errors.length} validationBehavior="aria" autoFocus>
                                            <Label>{draft.mode === "time" ? T("Custom seconds (5–3600)", "Eigene Dauer in Sekunden (5–3600)") : T("Custom word count (5–1000)", "Eigene Wortanzahl (5–1000)")}</Label>
                                            <Input min={5} max={draft.mode === "time" ? LIMITS.time : LIMITS.words} step={1} />
                                            {errors.length && <FieldError>{errors.length}</FieldError>}
                                        </TextField>
                                        : <div className="test-settings__locked"><span>{T("Custom lengths are included with Pro.", "Eigene Längen sind in Pro enthalten.")}</span><ProUpgradeLink feature="strictModes" locale={locale} /></div>)}
                                </section>}

                                {challenges && <section className="test-settings__section" aria-labelledby={`${id}-challenge`}>
                                    <h3 id={`${id}-challenge`}>{T("Challenge", "Herausforderung")}{access.locked && <span className="test-settings__pro"> · Pro</span>}</h3>
                                    <p className="test-settings__hint">{T("Stop at the first mistake, set a minimum accuracy, or prevent deletions.", "Beim ersten Fehler stoppen, eine Mindestgenauigkeit einstellen oder Löschen verhindern.")}</p>
                                    <div className="test-settings__switches">
                                        <Switch isDisabled={!canEdit} isSelected={draft.stopOnError} onChange={value => update({ stopOnError: value })}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("Stop on first mistake", "Beim ersten Fehler stoppen")}</Label></Switch.Content></Switch>
                                        <Switch isDisabled={!canEdit} isSelected={draft.noBackspace} onChange={value => update({ noBackspace: value })}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("No backspace", "Ohne Löschen")}</Label></Switch.Content></Switch>
                                    </div>
                                    <h4 id={`${id}-accuracy`}>{T("Minimum accuracy", "Mindestgenauigkeit")}</h4>
                                    <Choices label={T("Minimum accuracy", "Mindestgenauigkeit")} value={draft.accuracyChoice} isDisabled={!canEdit}
                                        onChange={value => { setErrors(e => ({ ...e, accuracy: undefined })); update({ accuracyChoice: value }); }}
                                        options={[{ id: "off", label: T("Off", "Aus") }, ...ACCURACY_PRESETS.map(value => ({ id: value, label: `${value}%` })), customKey]} />
                                    {canEdit && draft.accuracyChoice === CUSTOM && <TextField className="test-settings__custom" type="number" value={draft.customAccuracy} onChange={value => update({ customAccuracy: value })} isInvalid={!!errors.accuracy} validationBehavior="aria" autoFocus>
                                        <Label>{T("Custom minimum accuracy (1–100%)", "Eigene Mindestgenauigkeit (1–100 %)")}</Label>
                                        <Input min={1} max={100} step={1} />
                                        {errors.accuracy && <FieldError>{errors.accuracy}</FieldError>}
                                    </TextField>}
                                    <p className="test-settings__hint">{T("The accuracy minimum applies after the first 20 keystrokes. A run that breaks a rule ends early and is not counted in your averages.", "Die Mindestgenauigkeit gilt nach den ersten 20 Anschlägen. Ein Lauf, der eine Regel bricht, endet vorzeitig und zählt nicht zu deinen Durchschnittswerten.")}</p>
                                    {access.locked && <ProUpgradeLink feature="strictModes" locale={locale} />}
                                </section>}
                            </form>
                        </Modal.Body>}
                        <Modal.Footer className="test-settings__footer">
                            <KeyButton variant="ghost" onPress={resetDefaults}>{T("Reset to defaults", "Auf Standard zurücksetzen")}</KeyButton>
                            <span className="test-settings__spacer" />
                            <KeyButton variant="ghost" onPress={close}>{T("Cancel", "Abbrechen")}</KeyButton>
                            <KeyButton variant="primary" type="submit" form={`${id}-form`} isDisabled={typing}>{T("Apply", "Übernehmen")}</KeyButton>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    </>;
}
