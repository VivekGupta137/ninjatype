import { mergeLearnKeyMetrics, type LearnKeyMetrics } from "../learnKeyFeedback";
import type { LearnAttempt } from "./attempts";
import { visibleWindow, type HistoryTier } from "./historyWindow";

export interface KeyWindow {
    metrics: LearnKeyMetrics;
    /** Saved drills for this level that fall outside the tier's window. */
    lockedCount: number;
    /** Older key results that have no timestamp (saved before drills were logged) and so cannot be windowed. */
    legacyHidden: boolean;
}

const total = (keys?: LearnKeyMetrics) => Object.values(keys ?? {}).reduce((sum, m) => sum + m.attempts, 0);

/**
 * Key metrics for one finger level under the history tier.
 * Pro: the saved per-level totals, unchanged (includes results with no timestamp).
 * Guest/free: rebuilt from the timestamped drills inside the window. Totals saved before drills were logged
 * (or beyond the drill cap) have no date, so they count as older and stay hidden. Nothing stored is deleted.
 */
export function windowedKeyMetrics(opts: { saved: LearnKeyMetrics; attempts: readonly LearnAttempt[]; finger: string; level: number; tier: HistoryTier; now?: number }): KeyWindow {
    if (opts.tier === "pro") return { metrics: opts.saved, lockedCount: 0, legacyHidden: false };
    const drills = opts.attempts.filter(a => a.finger === opts.finger && a.level === opts.level && a.keys);
    const { visible, lockedCount } = visibleWindow(drills, { tier: opts.tier, now: opts.now, at: a => a.at });
    const metrics = visible.reduce<LearnKeyMetrics>((sum, a) => mergeLearnKeyMetrics(sum, a.keys!), {});
    const dated = drills.reduce((sum, a) => sum + total(a.keys), 0);
    return { metrics, lockedCount, legacyHidden: total(opts.saved) > dated };
}
