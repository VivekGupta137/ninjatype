import { useStore } from "@nanostores/react";
import {
    $history,
    $allSessions,
    $lifetimeStats,
    addSession,
    clearHistory,
    getSessionsByDateRange,
    calculateAvgWpm,
    calculateAvgAccuracy,
    calculateTotalTime,
    getBestWpm,
    getTodaySessions,
    type TypingSession,
    type TimeRange,
} from "@/store/history";
import { TIME_RANGES } from "@/constants/history";
import { useMemo } from "react";
import { $account } from "@/store/account";
import { historyTierFor, visibleWindow, type HistoryTier } from "@/lib/learn/historyWindow";

/** Lifetime stats computed from an explicit session list. */
export const lifetimeStatsFor = (sessions: TypingSession[]) => ({
    bestWpm: getBestWpm(sessions),
    todaysBest: getBestWpm(getTodaySessions(sessions)),
});

/**
 * Custom hook for managing typing history with filtering and statistics
 *
 * Provides business logic layer for the typing history feature, handling:
 * - Filtering sessions by time range
 * - Calculating aggregate statistics (avg WPM, accuracy, total time)
 * - Managing history lifecycle (clear all sessions)
 *
 * @param timeRange - The time range filter to apply. Valid values:
 *   - "1day": Last 24 hours
 *   - "7days": Last 7 days
 *   - "2weeks": Last 14 days
 *   - "1month": Last 30 days
 *   - "2months" / "6months" / "1year": Last 60 / 182 / 365 days (Pro)
 *   - "all": All sessions (default)
 *
 * @returns Object containing:
 *   - filteredSessions: Array of typing sessions within the selected time range
 *   - filteredStats: Aggregate statistics for filtered sessions (avg WPM, avg accuracy, session count)
 *   - formattedTotalTime: Human-readable total typing time (e.g., "2h 34m")
 *   - lifetimeStats: All-time and today's best WPM statistics
 *   - clearAllHistory: Function to clear all typing history (with confirmation)
 *
 * @example
 * ```tsx
 * // Filter by last 7 days
 * const { filteredSessions, filteredStats, clearAllHistory } = useHistory("7days");
 *
 * // Display stats
 * console.log(`Avg WPM: ${filteredStats.avgWpm}`);
 * console.log(`Sessions: ${filteredStats.sessionCount}`);
 *
 * // Clear history
 * clearAllHistory();
 * ```
 */
export const useHistory = (timeRange: TimeRange = "all", mode = "all", injectedSessions?: TypingSession[]) => {
    const storeSessions = useStore($allSessions);
    const storeLifetimeStats = useStore($lifetimeStats);
    // Injected sessions (e.g. a student's shared history) replace the browser's own history.
    const account = useStore($account);
    // Guests see no past attempts, free accounts the last 2 weeks, Pro everything (teacher-shared history is never limited).
    // While the account loads or fails nothing is hidden. Lifetime bests and streaks always use the full history; nothing is deleted.
    const tier: HistoryTier = historyTierFor(account, !!injectedSessions);
    const windowed = useMemo(() => visibleWindow(storeSessions, { tier, at: (s) => s.timestamp }), [storeSessions, tier]);
    const allSessions = injectedSessions ?? windowed.visible;
    const lockedCount = injectedSessions ? 0 : windowed.lockedCount;
    const lifetimeStats = useMemo(
        () => (injectedSessions ? lifetimeStatsFor(injectedSessions) : storeLifetimeStats),
        [injectedSessions, storeLifetimeStats],
    );

    /**
     * Memoized filtered sessions based on selected time range
     */
    const filteredSessions = useMemo(() => {
        const days = TIME_RANGES[timeRange].days;
        return getSessionsByDateRange(allSessions, days).filter(
            (session) => mode === "all" || (mode === "strict" ? session.strictMode === true : session.mode === mode),
        );
    }, [allSessions, timeRange, mode]);

    /**
     * Memoized statistics for filtered sessions
     */
    const filteredStats = useMemo(() => {
        const sessions = filteredSessions;
        return {
            sessionsCount: sessions.length,
            avgWpm: calculateAvgWpm(sessions),
            avgAccuracy: calculateAvgAccuracy(sessions),
            totalTime: calculateTotalTime(sessions),
        };
    }, [filteredSessions]);

    /**
     * Formatted total time for display (e.g., "2h 30m" or "45m")
     */
    const formattedTotalTime = useMemo(() => {
        const totalSeconds = filteredStats.totalTime;
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        }
        if (minutes === 0) return `${Math.round(totalSeconds)}s`;
        return `${minutes}m`;
    }, [filteredStats.totalTime]);

    /**
     * Clears all history with user confirmation
     */
    const clearAllHistory = () => {
        if (typeof window === "undefined") return;

        const confirmed = window.confirm(
            "Are you sure you want to delete all typing history? This action cannot be undone.",
        );

        if (confirmed) {
            clearHistory();
        }
    };

    return {
        // Data
        allSessions,
        lockedCount,
        tier,
        filteredSessions,
        lifetimeStats,
        filteredStats,
        formattedTotalTime,

        // Actions
        addSession: (session: TypingSession) => addSession(session),
        clearAllHistory,
    };
};
