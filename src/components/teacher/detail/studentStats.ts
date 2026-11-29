import type { RosterEntry, TypingSession } from "@/lib/teacher/types";
import { practiceStreaks } from "@/lib/practiceJourney";
import { calculateAvgAccuracy, calculateAvgWpm, calculateTotalTime, getBestWpm } from "@/store/history";

export const formatPracticeTime = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return minutes === 0 ? `${Math.round(totalSeconds)}s` : `${minutes}m`;
};

/** Newest first, matching the order of the owner's own history. */
export const newestFirst = (sessions: TypingSession[]): TypingSession[] => [...sessions].sort((a, b) => b.timestamp - a.timestamp);

export interface StudentOverviewStats {
    attempts: number; avgWpm: number; avgAccuracy: number; bestWpm: number; timePracticed: string;
    currentStreak: number; bestStreak: number;
}

export function studentOverviewStats(sessions: TypingSession[], now = new Date()): StudentOverviewStats {
    const streaks = practiceStreaks(sessions, now);
    return {
        attempts: sessions.length,
        avgWpm: calculateAvgWpm(sessions),
        avgAccuracy: calculateAvgAccuracy(sessions),
        bestWpm: getBestWpm(sessions),
        timePracticed: formatPracticeTime(calculateTotalTime(sessions)),
        currentStreak: streaks.current,
        bestStreak: streaks.best,
    };
}

export const studentName = (s: Pick<RosterEntry, "displayName" | "nickname">): string => s.nickname || s.displayName;

export const STATUS_CHIP: Record<string, { label: string; color: "success" | "warning" | "default" }> = {
    active: { label: "Active", color: "success" },
    pending: { label: "Awaiting approval", color: "warning" },
    paused: { label: "Paused (read-only)", color: "warning" },
    removed: { label: "Removed", color: "default" },
    left: { label: "Left", color: "default" },
};

/** "3 days ago"-style label for the last practice time. */
export function relativeTime(ts: number | null, now = Date.now()): string {
    if (!ts) return "No practice yet";
    const mins = Math.max(0, Math.floor((now - ts) / 60000));
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
}
