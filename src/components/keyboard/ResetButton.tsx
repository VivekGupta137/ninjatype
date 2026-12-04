import { $config, defaultConfig } from "@/store/config";
import { RotateCcw } from "lucide-react";
import { tr, type LearnLocale } from "@/lib/appLocale";
import KeyButton from "@/components/ui/KeyButton";
import { Hint } from "@/components/ui/InfoTip";

const ResetButton = ({ locale = "en" }: { locale?: LearnLocale }) => {
    const handleReset = () => {
        const isGhostRacePage = /^\/(?:ghost-race|online)\/?$/.test(window.location.pathname);
        if (isGhostRacePage) {
            window.location.reload();
            return;
        }

        $config.set({ ...defaultConfig, ...$config.get() });
    };
    const label = tr(locale, "Reset Sentence", "Satz zurücksetzen");

    return (
        <div id="reset-button">
            <Hint text={label}>
                <KeyButton isIconOnly variant="ghost" aria-label={label} onPress={handleReset}>
                    <RotateCcw size={18} aria-hidden="true" />
                </KeyButton>
            </Hint>
        </div>
    );
};

export default ResetButton;
