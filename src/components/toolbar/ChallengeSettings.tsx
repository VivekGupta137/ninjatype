import { useId, useState } from "react";
import { useStore } from "@nanostores/react";
import { FieldError, Input, Label, Switch, TextField } from "@heroui/react";
import { $config, type Config } from "@/store/config";
import { $kbTypingState } from "@/store/keyboard";
import { KBTYPINGSTATE } from "@/constants/keyboardState";
import { useEntitlement } from "@/hooks/useEntitlement";
import { tr, type LearnLocale } from "@/lib/appLocale";
import KeyButton from "@/components/ui/KeyButton";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import { ACCURACY_SAMPLE, readChallengeNumber } from "@/lib/strictPractice";

export default function ChallengeSettings({ config, locale }: { config: Config | null; locale: LearnLocale }) {
    const access = useEntitlement("strictModes");
    const typing = useStore($kbTypingState) === KBTYPINGSTATE.TYPING;
    const [open, setOpen] = useState(false);
    const [errors, setErrors] = useState<{ accuracy?: string; length?: string }>({});
    const id = useId();
    if (!access.enabled || !config || (access.pending && !access.pro)) return null;
    const T = (en: string, de: string) => tr(locale, en, de);
    const title = T("Challenge settings", "Herausforderungen");
    const lengthKey = config.mode === "time" ? "customSeconds" : "customWords";
    const length = config.mode === "quotes" ? "" : config[lengthKey];
    return <div className="challenge-settings">
        <KeyButton size="sm" variant="ghost" aria-expanded={open} aria-controls={open ? id : undefined} onPress={() => { setErrors({}); setOpen(value => !value); }}>
            {title}{access.locked ? " · Pro" : length ? ` · ${length}${config.mode === "time" ? "s" : T(" words", " Wörter")}` : ""}
        </KeyButton>
        {open && <div id={id} className="challenge-fields">
            <p>{T("Stop at the first mistake, set a minimum accuracy, prevent deletions, or choose a custom test length.", "Beim ersten Fehler stoppen, eine Mindestgenauigkeit einstellen, Löschen verhindern oder eine eigene Testlänge wählen.")}</p>
            {access.locked ? <>
                <Switch isDisabled><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("Stop on first mistake", "Beim ersten Fehler stoppen")}</Label></Switch.Content></Switch>
                <Switch isDisabled><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("No backspace", "Ohne Löschen")}</Label></Switch.Content></Switch>
                <ProUpgradeLink feature="strictModes" locale={locale} />
            </> : <form noValidate key={`${config.mode}:${length}:${config.accuracyLock}`} onSubmit={event => {
                event.preventDefault();
                if (typing) return;
                const values = new FormData(event.currentTarget);
                const accuracy = String(values.get("accuracy") ?? "").trim();
                const lengthValue = String(values.get("length") ?? "").trim();
                const max = config.mode === "time" ? 3600 : 1000;
                const problems = {
                    ...(accuracy && readChallengeNumber(accuracy, 1, 100) === null ? { accuracy: T("Enter a whole number from 1 to 100, or leave it blank.", "Gib eine ganze Zahl von 1 bis 100 ein oder lass das Feld leer.") } : {}),
                    ...(config.mode !== "quotes" && lengthValue && readChallengeNumber(lengthValue, 5, max) === null ? { length: config.mode === "time" ? T("Enter a whole number from 5 to 3600, or leave it blank.", "Gib eine ganze Zahl von 5 bis 3600 ein oder lass das Feld leer.") : T("Enter a whole number from 5 to 1000, or leave it blank.", "Gib eine ganze Zahl von 5 bis 1000 ein oder lass das Feld leer.") } : {}),
                };
                setErrors(problems);
                if (problems.accuracy || problems.length) return;
                $config.set({ ...$config.get(), accuracyLock: accuracy,
                    stopOnError: values.has("stopOnError") ? "on" : "off",
                    noBackspace: values.has("noBackspace") ? "on" : "off",
                    ...(config.mode === "quotes" ? {} : { [lengthKey]: lengthValue }) });
                setOpen(false);
            }}>
                <Switch isDisabled={typing} name="stopOnError" defaultSelected={config.stopOnError === "on"}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("Stop on first mistake", "Beim ersten Fehler stoppen")}</Label></Switch.Content></Switch>
                <Switch isDisabled={typing} name="noBackspace" defaultSelected={config.noBackspace === "on"}><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Content><Label>{T("No backspace", "Ohne Löschen")}</Label></Switch.Content></Switch>
                <TextField name="accuracy" type="number" defaultValue={config.accuracyLock} isDisabled={typing} isInvalid={!!errors.accuracy} validationBehavior="aria"><Label>{T("Minimum accuracy (%)", "Mindestgenauigkeit (%)")}</Label><Input min={1} max={100} step={1} />{errors.accuracy && <FieldError>{errors.accuracy}</FieldError>}</TextField>
                {config.mode !== "quotes" && <TextField name="length" type="number" defaultValue={length} isDisabled={typing} isInvalid={!!errors.length} validationBehavior="aria">
                    <Label>{config.mode === "time" ? T("Custom seconds (5–3600)", "Eigene Dauer in Sekunden (5–3600)") : T("Custom word count (5–1000)", "Eigene Wortanzahl (5–1000)")}</Label>
                    <Input min={5} max={config.mode === "time" ? 3600 : 1000} step={1} />
                    {errors.length && <FieldError>{errors.length}</FieldError>}
                </TextField>}
                <p>{T("Leave a number blank to use the preset or turn off the accuracy rule.", "Ein leeres Feld nutzt die Vorgabe oder schaltet die Genauigkeitsregel aus.")} {T(`The accuracy minimum applies after the first ${ACCURACY_SAMPLE} keystrokes.`, `Die Mindestgenauigkeit gilt nach den ersten ${ACCURACY_SAMPLE} Anschlägen.`)}</p>
                <KeyButton type="submit" size="sm" isDisabled={typing}>{T("Apply settings", "Einstellungen übernehmen")}</KeyButton>
            </form>}
        </div>}
    </div>;
}
