import type { LearnProgress } from "@/store/learn";
import { readLearnKeyMetric, type LearnKeyMetric } from "../learnKeyFeedback";
import { MIN_SAMPLES } from "../training/weakKeys";
import type { FingerType } from "@/constants/fingerKeys";

export interface LessonWeakKey { key: string; attempts: number; errors: number; errorRate: number; latency: number | null; typical: number | null; reasons: ("errors" | "slow")[] }
export interface LessonWeakLevel { finger: FingerType; level: number; keys: LessonWeakKey[] }

const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
export const MIN_LESSON_ERROR_RATE = 8;
export const SLOW_RATIO = 1.3;
export const MAX_LESSON_FOCUS = 3;

/** Weak keys per finger level from lesson key feedback. A key needs {@link MIN_SAMPLES} presses before it can be called weak. */
export function weakFromLessons(progress: LearnProgress): LessonWeakLevel[] {
    const out: LessonWeakLevel[] = [];
    for (const finger of Object.keys(progress) as FingerType[]) {
        progress[finger].levels.forEach((level, index) => {
            const stats = level.keyStats;
            if (!stats) return;
            const entries = Object.entries(stats) as [string, LearnKeyMetric][];
            const latencies = entries.filter(([, m]) => m.attempts >= MIN_SAMPLES && m.latencySamples > 0).map(([, m]) => readLearnKeyMetric(m).latency!);
            const typical = latencies.length >= 2 ? median(latencies) : null;
            const keys: LessonWeakKey[] = [];
            for (const [key, metric] of entries) {
                if (metric.attempts < MIN_SAMPLES || !/^[a-z]$/.test(key)) continue;
                const errorRate = (metric.errors / metric.attempts) * 100;
                const latency = readLearnKeyMetric(metric).latency;
                const reasons: LessonWeakKey["reasons"] = [];
                if (metric.errors >= 2 && errorRate >= MIN_LESSON_ERROR_RATE) reasons.push("errors");
                if (typical && latency && latency / typical > SLOW_RATIO) reasons.push("slow");
                if (reasons.length) keys.push({ key, attempts: metric.attempts, errors: metric.errors, errorRate, latency, typical, reasons });
            }
            keys.sort((a, b) => b.reasons.length - a.reasons.length || b.errorRate - a.errorRate || (a.key < b.key ? -1 : 1));
            if (keys.length) out.push({ finger, level: index + 1, keys: keys.slice(0, MAX_LESSON_FOCUS) });
        });
    }
    return out;
}

export function lessonEvidence(key: LessonWeakKey): string {
    const parts: string[] = [];
    if (key.reasons.includes("errors")) parts.push(`${key.errors} misses in ${key.attempts} (${Math.round(key.errorRate)}%)`);
    if (key.reasons.includes("slow") && key.latency && key.typical) parts.push(`${Math.round(key.latency)} ms per press vs ${Math.round(key.typical)} ms typical`);
    return `${key.key.toUpperCase()}: ${parts.join(", ")}`;
}
