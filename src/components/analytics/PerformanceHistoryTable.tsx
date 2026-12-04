import { lazy, Suspense, useState } from "react";
import { useHistory } from "@/hooks/useHistory";
import type { TimeRange } from "@/store/history";
import { FEATURES } from "@/lib/entitlements";
import { TIME_RANGES } from "@/constants/history";
import ProNudge from "@/components/ui/ProNudge";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import { useEntitlement } from "@/hooks/useEntitlement";
import { ArrowRight, History, ListChecks, LockKeyhole, Trash2 } from "lucide-react";
import { Card, Chip, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { AccountPrompt } from "@/components/account/RequireAccount";
import KeyLink from "@/components/ui/KeyLink";
import ShareWithTeacher from "@/components/classroom/ShareWithTeacher";
import HistorySyncControl from "@/components/account/HistorySyncControl";
import "@/styles/results.css";
import HistoryFilters from "./HistoryFilters";
import HistoryExportButton from "./HistoryExportButton";
import FilteredStats from "./FilteredStats";
import HistoryTable from "./HistoryTable";
// echarts is large; keep it off the history page's critical path.
const HistoryProgressChart = lazy(() => import("@/components/charts/HistoryProgressChart"));
import KeyAnalyticsSection from "./KeyAnalyticsSection";
import HistoryAdvancedStats from "./HistoryAdvancedStats";
import StreakInsights from "./StreakInsights";
import "@/styles/history.css";
import "@/styles/account-gate.css";

const PerformanceHistoryTable = () => {
    const [mode, setMode] = useState("all");
    const [timeRange, setTimeRange] = useState<TimeRange>("all");
    const { locked: limited } = useEntitlement("historyDepth");
    const activeRange = limited && TIME_RANGES[timeRange].pro ? "all" : timeRange;
    const {
        allSessions,
        lockedCount,
        tier,
        filteredSessions,
        lifetimeStats,
        filteredStats,
        formattedTotalTime,
    } = useHistory(activeRange, mode);
    const resetFilters = () => {
        setMode("all");
        setTimeRange("all");
    };

    const MODES = [
        { id: "all", label: "All modes" },
        { id: "time", label: "Time" },
        { id: "words", label: "Words" },
        { id: "quotes", label: "Quotes" },
        { id: "custom", label: "My material" },
        ...(FEATURES.strictModes.enabled ? [{ id: "strict", label: "Strict" }] : []),
    ];

    return (
        <div id="history-container">
            <header className="history-hero">
                <div className="history-hero-text">
                    <h1 className="history-title">History</h1>
                    <p className="history-subtitle">Your practice, over time.</p>
                </div>
                <div className="history-hero-actions">
                    {allSessions.length > 0 && (
                        <Chip size="md" variant="soft"><History size={14} aria-hidden="true" /><Chip.Label>{allSessions.length} {allSessions.length === 1 ? "attempt" : "attempts"} saved</Chip.Label></Chip>
                    )}
                    <HistorySyncControl />
                    <ShareWithTeacher />
                    <KeyLink href="/" variant="primary">Practice again<ArrowRight size={16} aria-hidden="true" /></KeyLink>
                </div>
            </header>

            {tier === "guest" && lockedCount > 0 ? (
                <AccountPrompt
                    state="out"
                    surface="history"
                    next="/history/"
                    icon={<History size={20} />}
                    eyebrow="Free account"
                    title="View your typing history"
                    reason="Please sign in with a free account to explore your past attempts and track your progress over the last 4 weeks."
                    note="Your saved attempts are kept safely in this browser — nothing has been deleted."
                />
            ) : allSessions.length > 0 || lockedCount > 0 ? (
                <>
                    <div className="history-filter-bar">
                        <HistoryFilters limited={limited} currentFilter={activeRange} onFilterChange={setTimeRange} />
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
                    <StreakInsights />
                    <Suspense fallback={<div className="history-progress-placeholder" aria-hidden="true" />}><HistoryProgressChart sessions={filteredSessions} mode={mode} /></Suspense>
                    <Card className="history-sessions-panel" aria-labelledby="history-sessions-heading">
                        <Card.Header>
                            <div className="res-card-head"><ListChecks size={16} aria-hidden="true" /><Card.Title id="history-sessions-heading">Attempts</Card.Title></div>
                        </Card.Header>
                        <Card.Content>
                            <HistoryTable sessions={filteredSessions} onResetFilters={resetFilters} />
                            {lockedCount > 0 && (
                                <div className="gate-locked history-locked" role="status">
                                    <span className="gate-locked-text">
                                        <LockKeyhole size={15} aria-hidden="true" />
                                        <span>
                                            {lockedCount} earlier {lockedCount === 1 ? "attempt" : "attempts"} (older than 4 weeks) {lockedCount === 1 ? "is" : "are"} safely saved and still {lockedCount === 1 ? "counts" : "count"} toward your bests and streaks.
                                        </span>
                                    </span>
                                    <ProUpgradeLink feature="historyDepth" />
                                </div>
                            )}
                        </Card.Content>
                    </Card>
                    {lockedCount > 0 && <ProNudge feature="historyDepth">Earlier sessions are saved and available with Pro.</ProNudge>}
                    <KeyAnalyticsSection tier={tier} />
                    <HistoryAdvancedStats sessions={filteredSessions} />
                </>
            ) : (
                <>
                    <StreakInsights />
                    <Card className="history-first-attempt" aria-labelledby="history-empty-title">
                        <Card.Content>
                            <div className="history-empty-keys" aria-hidden="true">
                                <kbd>a</kbd><kbd>s</kbd><kbd>d</kbd><kbd>f</kbd>
                            </div>
                            <h2 id="history-empty-title">No attempts yet</h2>
                            <p>Complete a typing test to start your history.</p>
                            <KeyLink href="/" variant="primary">Start typing<ArrowRight size={16} aria-hidden="true" /></KeyLink>
                        </Card.Content>
                    </Card>
                </>
            )}

            <footer className="history-footer">
                <Chip size="sm" variant="soft"><Chip.Label>Saved in this browser</Chip.Label></Chip>
                <HistoryExportButton />
                {allSessions.length > 0 && (
                    <KeyLink href="/settings/#reset-training-data" variant="ghost" size="sm" className="history-manage">
                        <Trash2 size={14} aria-hidden="true" />Manage history
                    </KeyLink>
                )}
            </footer>
        </div>
    );
};
export default PerformanceHistoryTable;
