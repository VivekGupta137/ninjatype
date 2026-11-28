import { mergeLearnKeyMetrics, readLearnKeyMetric, type LearnKeyMetrics } from "../learnKeyFeedback";
import type { LearnAttempt } from "./attempts";

const DAY = 86_400_000;
const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const round1 = (value: number) => Math.round(value * 10) / 10;

export interface TrendPoint { at: number; wpm: number; accuracy: number }
export interface LevelTrend {
    finger: LearnAttempt["finger"];
    level: number;
    attempts: number;
    series: TrendPoint[];
    /** Average of the first and the latest few drills, so one lucky drill does not look like progress. */
    early: { wpm: number; accuracy: number };
    recent: { wpm: number; accuracy: number };
    deltaWpm: number;
    deltaAccuracy: number;
}
export const MIN_TREND_ATTEMPTS = 3;
const WINDOW = 3;

/** One trend per finger lesson level that has enough drills to compare. Oldest drill first in `series`. */
export function levelTrends(attempts: LearnAttempt[]): LevelTrend[] {
    const groups = new Map<string, LearnAttempt[]>();
    for (const attempt of attempts) {
        if (attempt.finger === "custom") continue;
        const key = `${attempt.finger}:${attempt.level}`;
        groups.set(key, [...(groups.get(key) ?? []), attempt]);
    }
    const trends: LevelTrend[] = [];
    for (const list of groups.values()) {
        if (list.length < MIN_TREND_ATTEMPTS) continue;
        const sorted = [...list].sort((a, b) => a.at - b.at);
        const size = Math.min(WINDOW, Math.floor(sorted.length / 2));
        const early = sorted.slice(0, size), recent = sorted.slice(-size);
        const mean = (items: LearnAttempt[]) => ({ wpm: round1(avg(items.map(item => item.wpm))), accuracy: round1(avg(items.map(item => item.accuracy))) });
        const e = mean(early), r = mean(recent);
        trends.push({
            finger: sorted[0].finger, level: sorted[0].level, attempts: sorted.length,
            series: sorted.map(({ at, wpm, accuracy }) => ({ at, wpm, accuracy })),
            early: e, recent: r, deltaWpm: round1(r.wpm - e.wpm), deltaAccuracy: round1(r.accuracy - e.accuracy),
        });
    }
    const order = ["pointer", "middle", "ring", "pinky"];
    return trends.sort((a, b) => order.indexOf(a.finger) - order.indexOf(b.finger) || a.level - b.level);
}

export interface KeyTrend {
    key: string;
    earlyLatency: number;
    recentLatency: number;
    /** Negative = faster. */
    deltaLatency: number;
    earlyAccuracy: number | null;
    recentAccuracy: number | null;
    direction: "faster" | "slower" | "steady";
}
/** Latency change that counts as real movement rather than noise. */
export const MEANINGFUL_LATENCY_MS = 25;
const MIN_LATENCY_SAMPLES = 3;

/** Per-key before and after for one finger level, from the first drills against the latest ones. */
export function keyTrends(attempts: LearnAttempt[], finger: LearnAttempt["finger"], level: number): KeyTrend[] {
    const withKeys = attempts.filter(a => a.finger === finger && a.level === level && a.keys).sort((a, b) => a.at - b.at);
    if (withKeys.length < MIN_TREND_ATTEMPTS) return [];
    const size = Math.min(WINDOW, Math.floor(withKeys.length / 2));
    const fold = (items: LearnAttempt[]): LearnKeyMetrics => items.reduce<LearnKeyMetrics>((all, item) => mergeLearnKeyMetrics(all, item.keys ?? {}), {});
    const early = fold(withKeys.slice(0, size)), recent = fold(withKeys.slice(-size));
    const out: KeyTrend[] = [];
    for (const key of Object.keys(recent)) {
        const a = readLearnKeyMetric(early[key]), b = readLearnKeyMetric(recent[key]);
        if (a.latency === null || b.latency === null) continue;
        if ((early[key]?.latencySamples ?? 0) < MIN_LATENCY_SAMPLES || (recent[key]?.latencySamples ?? 0) < MIN_LATENCY_SAMPLES) continue;
        const delta = Math.round(b.latency - a.latency);
        out.push({
            key, earlyLatency: Math.round(a.latency), recentLatency: Math.round(b.latency), deltaLatency: delta,
            earlyAccuracy: a.accuracy === null ? null : Math.round(a.accuracy), recentAccuracy: b.accuracy === null ? null : Math.round(b.accuracy),
            direction: delta <= -MEANINGFUL_LATENCY_MS ? "faster" : delta >= MEANINGFUL_LATENCY_MS ? "slower" : "steady",
        });
    }
    return out.sort((x, y) => x.deltaLatency - y.deltaLatency || (x.key < y.key ? -1 : 1));
}

export interface LessonWeek { drills: number; practiceDays: number; levelsPassed: number; keysFaster: number }
/** Lessons in the last 7 days, for the weekly review. */
export function lessonWeek(attempts: LearnAttempt[], now = Date.now()): LessonWeek {
    const week = attempts.filter(a => a.at > now - 7 * DAY && a.at <= now);
    const days = new Set(week.map(a => new Date(a.at).toDateString()));
    const passed = new Set(week.filter(a => a.finger !== "custom" && a.stars >= 10 && a.accuracy >= 95).map(a => `${a.finger}:${a.level}`));
    const keysFaster = new Set<string>();
    for (const trend of levelTrends(attempts)) for (const k of keyTrends(attempts, trend.finger, trend.level)) if (k.direction === "faster") keysFaster.add(`${trend.finger}:${trend.level}:${k.key}`);
    return { drills: week.length, practiceDays: days.size, levelsPassed: passed.size, keysFaster: keysFaster.size };
}
