import { BookOpen, Shuffle } from "lucide-react";
import { nextPassage } from "@/store/keyboard";
import KeyButton from "@/components/ui/KeyButton";
import { Hint } from "@/components/ui/InfoTip";
import { tr, type LearnLocale } from "@/lib/appLocale";
import "@/styles/ui.css";

/** Quick settings for Passages mode: the passage set and a key for another passage (the book credit sits under the text). */
export default function PassageQuickSettings({ locale = "en" }: { locale?: LearnLocale }) {
    const another = tr(locale, "Another passage", "Anderer Textauszug");
    // Hand focus back to the typing input so the new passage can be typed straight away.
    const shuffle = () => { nextPassage(); requestAnimationFrame(() => document.getElementById("kb-hidden-input")?.focus({ preventScroll: true })); };
    return (
        <div className="config-step-wrap passage-quick">
            <p className="passage-credit"><BookOpen size={16} aria-hidden="true" /><span>{tr(locale, "Classic books", "Klassiker")}</span></p>
            <Hint text={another}>
                <KeyButton isIconOnly variant="ghost" size="sm" aria-label={another} onPress={shuffle}><Shuffle size={16} aria-hidden="true" /></KeyButton>
            </Hint>
        </div>
    );
}
