import { $config, defaultConfig } from "@/store/config";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { BookOpen, CaseSensitive, Clock4, Quote } from "lucide-react";
import { hasPassages } from "@/constants/passages";
import { tr, type LearnLocale } from "@/lib/appLocale";
import "@/styles/ui.css";

type Mode = typeof defaultConfig.mode;
const MODES: { id: Mode; en: string; de: string; icon: React.ReactNode }[] = [
    { id: "time", en: "Time", de: "Zeit", icon: <Clock4 className="mode-icon mode-icon--clock" /> },
    { id: "words", en: "Words", de: "Wörter", icon: <CaseSensitive className="mode-icon mode-icon--words" /> },
    { id: "quotes", en: "Quotes", de: "Zitate", icon: <Quote className="mode-icon mode-icon--quote" /> },
    { id: "passages", en: "Passages", de: "Textauszüge", icon: <BookOpen className="mode-icon mode-icon--book" /> },
];

const ConfigMode = ({ config, locale = "en" }: { config: ReturnType<typeof $config.get> | null; locale?: LearnLocale }) => (
    <ToggleButtonGroup
        className="key-group config-mode-group"
        aria-label={tr(locale, "Test mode", "Testmodus")}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={new Set(config ? [config.mode] : [])}
        onSelectionChange={keys => { const mode = Array.from(keys)[0] as Mode | undefined; if (mode) $config.setKey("mode", mode); }}
    >
        {MODES.filter(m => m.id !== "passages" || hasPassages(locale) || config?.mode === "passages").map(m => (
            <ToggleButton key={m.id} id={m.id} className="key-btn key-btn--ghost config-key" aria-label={tr(locale, m.en, m.de)}>
                {m.icon}<span className="config-label">{tr(locale, m.en, m.de)}</span>
            </ToggleButton>
        ))}
    </ToggleButtonGroup>
);

export default ConfigMode;
