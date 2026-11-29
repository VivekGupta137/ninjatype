import { useState } from "react";
import { Card, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { ListChecks } from "lucide-react";
import { useHistory } from "@/hooks/useHistory";
import type { TimeRange, TypingSession } from "@/store/history";
import HistoryFilters from "@/components/analytics/HistoryFilters";
import FilteredStats from "@/components/analytics/FilteredStats";
import HistoryTable from "@/components/analytics/HistoryTable";
import HistoryAdvancedStats from "@/components/analytics/HistoryAdvancedStats";
import HistoryProgressChart from "@/components/charts/HistoryProgressChart";
import "@/styles/results.css";
import "@/styles/history.css";

const MODES = [
    { id: "all", label: "All modes" },
    { id: "time", label: "Time" },
    { id: "words", label: "Words" },
    { id: "quotes", label: "Quotes" },
    { id: "custom", label: "My material" },
];

/** The /history/ analytics (filters, stats, progress, attempts, advanced stats and finger chart) rendered from a student's shared sessions. */
export default function StudentAnalytics({ sessions }: { sessions: TypingSession[] }) {
    const [mode, setMode] = useState("all");
    const [timeRange, setTimeRange] = useState<TimeRange>("all");
    const { filteredSessions, lifetimeStats, filteredStats, formattedTotalTime } = useHistory(timeRange, mode, sessions);
    const resetFilters = () => { setMode("all"); setTimeRange("all"); };

    return (
        <div className="tdt-analytics" id="history-container">
            <div className="history-filter-bar">
                <HistoryFilters currentFilter={timeRange} onFilterChange={setTimeRange} />
                <ToggleButtonGroup
                    className="key-group history-mode-group"
                    aria-label="Test mode"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={new Set([mode])}
                    onSelectionChange={keys => { const v = Array.from(keys)[0] as string | undefined; if (v) setMode(v); }}
                >
                    {MODES.map(m => <ToggleButton key={m.id} id={m.id} className="key-btn key-btn--ghost">{m.label}</ToggleButton>)}
                </ToggleButtonGroup>
            </div>
            <FilteredStats
                sessionsCount={filteredStats.sessionsCount}
                avgWpm={filteredStats.avgWpm}
                totalTime={formattedTotalTime}
                avgAccuracy={filteredStats.avgAccuracy}
                bestWpm={lifetimeStats.bestWpm}
                todaysBest={lifetimeStats.todaysBest}
            />
            <HistoryProgressChart sessions={filteredSessions} mode={mode} />
            <Card className="history-sessions-panel" aria-labelledby="tdt-attempts-heading">
                <Card.Header>
                    <div className="res-card-head"><ListChecks size={16} aria-hidden="true" /><Card.Title id="tdt-attempts-heading">Attempts</Card.Title></div>
                </Card.Header>
                <Card.Content>
                    <HistoryTable sessions={filteredSessions} onResetFilters={resetFilters} hideShare />
                </Card.Content>
            </Card>
            <HistoryAdvancedStats sessions={filteredSessions} />
            <p className="tdt-note">Per-key heatmaps stay on the student's device; the finger chart above uses the summary they share.</p>
        </div>
    );
}
