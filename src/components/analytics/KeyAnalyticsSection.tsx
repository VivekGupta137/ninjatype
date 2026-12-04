import { CardInfo } from "@/components/analytics/MetricCard";
import { useMemo, useState } from "react";
import { useStore } from "@nanostores/react";
import {
    $keypressAnalytics,
    getAttemptCountForRange,
    getKeyStatsForRange,
    type KeyAnalyticsRange,
} from "@/store/keypressAnalytics";
import { windowKeypressAnalytics } from "@/lib/keypressWindow";
import type { HistoryTier } from "@/lib/learn/historyWindow";
import ProKeyHeatmap from "./ProKeyHeatmap";
import { Card } from "@heroui/react";
import FilterTabs from "@/components/ui/FilterTabs";
import { Keyboard } from "lucide-react";
import "@/styles/results.css";

const RANGE_LABELS: Record<KeyAnalyticsRange, string> = {
    latest: "Latest",
    last5: "Last 5",
    last10: "Last 10",
    overTime: "6 months",
};

const RANGE_ORDER: KeyAnalyticsRange[] = [
    "latest",
    "last5",
    "last10",
    "overTime",
];

const rangeDescription = (range: KeyAnalyticsRange, count: number): string => {
    if (count === 0) return "Your slowest and most error-prone keys appear here.";
    if (range === "latest") return "Latest attempt · all test modes.";
    if (range === "overTime") {
        return `${count} month${count === 1 ? "" : "s"} · all test modes.`;
    }
    return `${count} recent attempts · all test modes.`;
};

/** `tier` comes from `useHistory`; injected (teacher-shared) views pass "pro" so nothing is limited. */
const KeyAnalyticsSection = ({ tier = "pro" }: { tier?: HistoryTier }) => {
    const stored = useStore($keypressAnalytics);
    const data = useMemo(() => windowKeypressAnalytics(stored, tier), [stored, tier]);
    const [range, setRange] = useState<KeyAnalyticsRange>("latest");
    const keys = useMemo(() => getKeyStatsForRange(range, data), [range, data]);
    const count = getAttemptCountForRange(range, data);

    if (tier === "guest") return null;

    return (
        <Card className="history-keys" aria-labelledby="key-analytics-heading">
            <Card.Header>
                <div className="history-progress-heading">
                    <div>
                        <div className="res-card-head"><Keyboard size={16} aria-hidden="true" /><Card.Title id="key-analytics-heading">Key performance</Card.Title><CardInfo label="About key performance" title="Key performance">How quickly and accurately you hit each key. Delay rates every key against your own fastest and slowest keys; error rate is the share of mistyped presses. Great and Good keys are fine — practise the Okay and Weak ones with a lesson that drills them.</CardInfo></div>
                        <Card.Description>{rangeDescription(range, count)}</Card.Description>
                    </div>
                    <FilterTabs size="sm" className="key-analytics-range" aria-label="Key analytics range" items={RANGE_ORDER.map(value => ({ id: value, label: RANGE_LABELS[value] }))} selectedKey={range} onSelectionChange={setRange} />
                </div>
            </Card.Header>
            <Card.Content>
                <ProKeyHeatmap keys={keys} compact showMetricToggle emptyMessage="Complete a typing test to see key analytics." />
            </Card.Content>
        </Card>
    );
};

export default KeyAnalyticsSection;
