import { CardInfo } from "@/components/analytics/MetricCard";
import { useState } from "react";
import { Card } from "@heroui/react";
import { SelectField } from "@/components/ui/Fields";
import { historyModes } from "@/components/analytics/historyModes";
import { DEFAULT_TIME_RANGE } from "@/constants/history";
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

const MODES = historyModes();

/** The /history/ analytics (filters, stats, progress, attempts, advanced stats and finger chart) rendered from a student's shared sessions. */
export default function StudentAnalytics({ sessions }: { sessions: TypingSession[] }) {
    const [mode, setMode] = useState("all");
    const [timeRange, setTimeRange] = useState<TimeRange>(DEFAULT_TIME_RANGE);
    const { filteredSessions, lifetimeStats, filteredStats, formattedTotalTime } = useHistory(timeRange, mode, sessions);
    const resetFilters = () => { setMode("all"); setTimeRange("all"); };

    return (
        <div className="tdt-analytics" id="history-container">
            <div className="history-filter-bar">
                <HistoryFilters hideLabel currentFilter={timeRange} onFilterChange={setTimeRange} />
                <SelectField hideLabel className="history-mode-select" label="Test mode" value={mode} onChange={setMode} options={MODES} />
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
                    <div className="res-card-head"><ListChecks size={16} aria-hidden="true" /><Card.Title id="tdt-attempts-heading">Attempts</Card.Title><CardInfo label="About the attempts list" title="Attempts">Every finished test in the selected period, newest first. WPM counts correct words per minute, accuracy the share of correct keystrokes, errors the mistyped characters. Sort by any column to find the strongest and weakest runs.</CardInfo></div>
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
