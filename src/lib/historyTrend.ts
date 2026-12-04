import type { TypingSession } from "@/store/history";

export type HistoryTrend = {
    /** Attempts in each compared window. */
    window: number;
    /** Average WPM of the latest window minus the window before it. */
    wpmDelta: number;
    /** Average accuracy (percentage points) of the latest window minus the window before it. */
    accuracyDelta: number;
};

const avg = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * Compares the latest `size` scored attempts with the `size` before them.
 * Shrinks the window for short histories; needs at least 4 scored attempts.
 */
export function historyTrend(sessions: readonly TypingSession[], size = 5): HistoryTrend | null {
    const scored = sessions.filter(s => !s.strictFailure).sort((a, b) => a.timestamp - b.timestamp);
    const window = Math.min(size, Math.floor(scored.length / 2));
    if (window < 2) return null;
    const latest = scored.slice(-window);
    const previous = scored.slice(-2 * window, -window);
    return {
        window,
        wpmDelta: Math.round(avg(latest.map(s => s.wpm)) - avg(previous.map(s => s.wpm))),
        accuracyDelta: Math.round((avg(latest.map(s => s.accuracy)) - avg(previous.map(s => s.accuracy))) * 10) / 10,
    };
}
