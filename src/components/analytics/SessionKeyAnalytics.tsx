import { useMemo } from "react";
import { useStore } from "@nanostores/react";
import { $keypressEvents } from "@/store/analytics";
import { aggregateKeyStats } from "@/lib/keypressStats";
import ProKeyHeatmap from "./ProKeyHeatmap";
import { tr, type LearnLocale } from "@/lib/appLocale";

const SessionKeyAnalytics = ({ locale = "en" }: { locale?: LearnLocale }) => {
    const events = useStore($keypressEvents);
    const keys = useMemo(() => aggregateKeyStats(events), [events]);
    return (
        <section
            className="result-panel session-key-analytics"
            aria-label={tr(locale, "Per-key delay and errors", "Verzögerung und Fehler pro Taste")}
        >
            <ProKeyHeatmap keys={keys} compact locale={locale} />
        </section>
    );
};
export default SessionKeyAnalytics;
