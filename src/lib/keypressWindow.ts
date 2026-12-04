import type { KeypressAnalyticsData } from "@/store/keypressAnalytics";
import { toMonthKey } from "@/store/keypressAnalytics";
import { FREE_HISTORY_DAYS, type HistoryTier } from "@/lib/learn/historyWindow";

const DAY_MS = 86_400_000;

/**
 * Key analytics visible to a tier. Stored data is never changed; this returns a view.
 * - pro: everything. guest: nothing.
 * - free: attempts carry timestamps so `recentAttempts` is cut exactly at 14 days.
 *   Monthly buckets have no finer granularity, so months that overlap the 28-day window are kept
 *   (the "6 months" range can therefore include up to ~1 month of older presses for free accounts).
 */
export function windowKeypressAnalytics(data: KeypressAnalyticsData, tier: HistoryTier, now: number = Date.now()): KeypressAnalyticsData {
    if (tier === "pro") return data;
    if (tier === "guest") return { ...data, recentAttempts: [], monthlyBuckets: {} };
    const cutoff = now - FREE_HISTORY_DAYS * DAY_MS;
    const firstMonth = toMonthKey(cutoff);
    return {
        ...data,
        recentAttempts: data.recentAttempts.filter(a => a.timestamp >= cutoff),
        monthlyBuckets: Object.fromEntries(Object.entries(data.monthlyBuckets).filter(([month]) => month >= firstMonth)),
    };
}
