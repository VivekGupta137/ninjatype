import { CardInfo } from "@/components/analytics/MetricCard";
import { lazy, Suspense, useMemo, useState } from "react";
import { useHistory } from "@/hooks/useHistory";
import type { TimeRange } from "@/store/history";
import { FEATURES } from "@/lib/entitlements";
import { DEFAULT_TIME_RANGE, FREE_WIDEST_RANGE, TIME_RANGES } from "@/constants/history";
import ProNudge from "@/components/ui/ProNudge";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import { useEntitlement } from "@/hooks/useEntitlement";
import { ArrowRight, History, ListChecks, LockKeyhole, RotateCcw, Trash2 } from "lucide-react";
import { Card, Chip } from "@heroui/react";
import { SelectField } from "@/components/ui/Fields";
import Notice from "@/components/ui/Notice";
import { historyTrend } from "@/lib/historyTrend";
import { AccountPrompt } from "@/components/account/RequireAccount";
import KeyLink from "@/components/ui/KeyLink";
import KeyButton from "@/components/ui/KeyButton";
import PageHeader from "@/components/ui/PageHeader";
import ShareWithTeacher from "@/components/classroom/ShareWithTeacher";
import HistorySyncControl from "@/components/account/HistorySyncControl";
import "@/styles/results.css";
import HistoryFilters from "./HistoryFilters";
import { historyModes } from "./historyModes";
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

export const FREE_RECENT_ATTEMPTS = 10;

const PerformanceHistoryTable = () => {
    const [mode, setMode] = useState("all");
    const [timeRange, setTimeRange] = useState<TimeRange>(DEFAULT_TIME_RANGE);
    const [lockedRange, setLockedRange] = useState<TimeRange | null>(null);
    const { locked: limited } = useEntitlement("historyDepth");
    const activeRange = limited && (TIME_RANGES[timeRange].pro || timeRange === "all") ? FREE_WIDEST_RANGE : timeRange;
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
        setTimeRange(DEFAULT_TIME_RANGE);
        setLockedRange(null);
    };
    // Widest period the account can see: "All time" (Pro) or the free 2-week window.
    const showAll = () => {
        setMode("all");
        setTimeRange(limited ? FREE_WIDEST_RANGE : "all");
        setLockedRange(null);
    };
    const changeRange = (range: TimeRange) => {
        setTimeRange(range);
        setLockedRange(null);
    };
    const isFree = tier === "free";
    const filtersActive = mode !== "all" || activeRange !== DEFAULT_TIME_RANGE;
    const hiddenRecentCount = isFree ? Math.max(0, filteredSessions.length - FREE_RECENT_ATTEMPTS) : 0;
    const trend = useMemo(() => historyTrend(filteredSessions), [filteredSessions]);

    const MODES = historyModes({ strict: FEATURES.strictModes.enabled });

    return (
        <div id="history-container">
            <PageHeader
                title="History"
                eyebrow={allSessions.length > 0 ? (
                    <Chip size="sm" variant="soft"><History size={12} aria-hidden="true" /><Chip.Label>{allSessions.length} {allSessions.length === 1 ? "attempt" : "attempts"} saved</Chip.Label></Chip>
                ) : undefined}
                lede="Your typing practice over time: speed, accuracy, streaks and the keys that slow you down."
                actions={<>
                    <HistorySyncControl />
                    <ShareWithTeacher />
                    {allSessions.length > 0 && <KeyLink href="/" variant="primary">Practice again<ArrowRight size={16} aria-hidden="true" /></KeyLink>}
                </>}
            />

            {tier === "guest" && lockedCount > 0 ? (
                <AccountPrompt
                    state="out"
                    surface="history"
                    next="/history/"
                    icon={<History size={20} />}
                    eyebrow="Free account"
                    title="View your typing history"
                    reason="Please sign in with a free account to explore your past attempts and track your progress over the last 2 weeks."
                    note="Your saved attempts are kept safely in this browser — nothing has been deleted."
                />
            ) : allSessions.length > 0 || lockedCount > 0 ? (
                <>
                    <div className="history-toolbar">
                        <div className="history-filter-bar" role="group" aria-label="Filter attempts">
                            <HistoryFilters hideLabel limited={limited} currentFilter={activeRange} onFilterChange={changeRange} onLockedSelect={setLockedRange} />
                            <SelectField hideLabel className="history-mode-select" label="Test mode" value={mode} onChange={setMode} options={MODES} />
                            <p className="history-filter-summary" aria-live="polite">
                                <span><strong>{filteredSessions.length}</strong> of {allSessions.length} {allSessions.length === 1 ? "attempt" : "attempts"}</span>
                                {filtersActive && (
                                    <KeyButton size="sm" variant="ghost" onPress={resetFilters}>
                                        <RotateCcw size={14} aria-hidden="true" />Reset
                                    </KeyButton>
                                )}
                            </p>
                        </div>
                        {lockedRange && (
                            <Notice
                                tone="accent"
                                variant="outline"
                                title={`${TIME_RANGES[lockedRange].label} of history is a Pro feature`}
                                actions={<ProUpgradeLink feature="historyDepth" />}
                                onClose={() => setLockedRange(null)}
                            >
                                Free accounts show the last 2 weeks. Older attempts stay saved and appear as soon as you upgrade.
                            </Notice>
                        )}
                    </div>
                    <FilteredStats
                        sessionsCount={filteredStats.sessionsCount}
                        avgWpm={filteredStats.avgWpm}
                        totalTime={formattedTotalTime}
                        avgAccuracy={filteredStats.avgAccuracy}
                        bestWpm={lifetimeStats.bestWpm}
                        todaysBest={lifetimeStats.todaysBest}
                        trend={trend}
                    />
                    <Suspense fallback={<div className="history-progress-placeholder" aria-hidden="true" />}><HistoryProgressChart sessions={filteredSessions} mode={mode} /></Suspense>
                    <Card className="history-sessions-panel" aria-labelledby="history-sessions-heading">
                        <Card.Header>
                            <div className="res-card-head"><ListChecks size={16} aria-hidden="true" /><Card.Title id="history-sessions-heading">Attempts</Card.Title><CardInfo label="About the attempts list" title="Attempts">Every finished test in the selected period, newest first. WPM counts correct words per minute, accuracy the share of correct keystrokes, errors the mistyped characters. Your best attempt is highlighted. Sort by any column to find your strongest and weakest runs.</CardInfo></div>
                        </Card.Header>
                        <Card.Content>
                            <HistoryTable sessions={filteredSessions} onResetFilters={showAll} resetLabel={limited ? "Show the last 2 weeks" : "Show all attempts"} maxRows={isFree ? FREE_RECENT_ATTEMPTS : undefined} />
                            {(lockedCount > 0 || hiddenRecentCount > 0) && (
                                <div className="gate-locked history-locked" role="status">
                                    <span className="gate-locked-text">
                                        <LockKeyhole size={15} aria-hidden="true" />
                                        <span>
                                            {lockedCount > 0
                                                ? `${lockedCount} earlier ${lockedCount === 1 ? "attempt" : "attempts"} (older than 2 weeks) ${lockedCount === 1 ? "is" : "are"} safely saved and still ${lockedCount === 1 ? "counts" : "count"} toward your bests and streaks.`
                                                : `Free accounts show your ${FREE_RECENT_ATTEMPTS} most recent attempts. ${hiddenRecentCount} older ${hiddenRecentCount === 1 ? "attempt is" : "attempts are"} safely saved and still ${hiddenRecentCount === 1 ? "counts" : "count"} toward your stats.`}
                                        </span>
                                    </span>
                                    <ProUpgradeLink feature="historyDepth" />
                                </div>
                            )}
                        </Card.Content>
                    </Card>
                    {lockedCount > 0 && <ProNudge feature="historyDepth">Earlier sessions are saved and available with Pro.</ProNudge>}
                    <StreakInsights />
                    <KeyAnalyticsSection tier={tier} />
                    <HistoryAdvancedStats sessions={filteredSessions} />
                </>
            ) : (
                <>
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
                    <StreakInsights />
                </>
            )}

            <footer className="history-footer">
                <Chip size="sm" variant="soft"><Chip.Label>Saved in this browser</Chip.Label></Chip>
                <HistoryExportButton />
                {allSessions.length > 0 && (
                    <KeyLink href="/settings/#reset-training-data" variant="ghost" tone="danger" size="sm">
                        <Trash2 size={14} aria-hidden="true" />Manage history
                    </KeyLink>
                )}
            </footer>
        </div>
    );
};
export default PerformanceHistoryTable;
