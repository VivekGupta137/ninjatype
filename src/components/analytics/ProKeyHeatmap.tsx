import ProLock from "@/components/ui/ProLock";
import type { KeyMetric } from "@/lib/keypressStats";
import { tr, type LearnLocale } from "@/lib/appLocale";
import KeyAnalyticsHeatmap from "./KeyAnalyticsHeatmap";

const SAMPLE: Record<string, KeyMetric> = {
    a: { presses: 12, expected: 13, errors: 1, totalLatencyMs: 1680 },
    s: { presses: 10, expected: 12, errors: 2, totalLatencyMs: 1900 },
    f: { presses: 11, expected: 11, errors: 0, totalLatencyMs: 1320 },
    j: { presses: 10, expected: 10, errors: 0, totalLatencyMs: 1100 },
};

export default function ProKeyHeatmap({ locale = "en", ...props }: Parameters<typeof KeyAnalyticsHeatmap>[0] & { locale?: LearnLocale }) {
    return <ProLock feature="advancedStats" locale={locale} title={tr(locale, "See your speed and errors by key", "Sieh Tempo und Fehler pro Taste")} preview={<KeyAnalyticsHeatmap keys={SAMPLE} compact />}>
        <KeyAnalyticsHeatmap {...props} />
    </ProLock>;
}
