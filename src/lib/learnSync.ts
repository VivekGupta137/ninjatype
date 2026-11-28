import { mergeAttempts, sanitizeAttempts, type LearnAttempt } from "./learn/attempts";

/** Pure merge rules for lesson sync, shared by the browser and the account API (relative imports only). */
const FINGERS = ["pointer", "middle", "ring", "pinky"] as const;
const LEVELS = 3;
export const MAX_LEARN_DOC_BYTES = 400_000;

interface KeyMetric { attempts: number; errors: number; latencySamples: number; totalLatencyMs: number }
export interface SyncLevel { bestWPM: number; bestAccuracy: number; stars: number; completed: boolean; keyStats?: Record<string, KeyMetric> }
export interface SyncFinger { bestWPM: number; bestAccuracy: number; levels: SyncLevel[] }
export type SyncProgress = Partial<Record<(typeof FINGERS)[number], SyncFinger>>;
export interface LearnDoc { progress: SyncProgress; attempts: LearnAttempt[] }

const num = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
const total = (stats?: Record<string, KeyMetric>) => Object.values(stats ?? {}).reduce((sum, metric) => sum + (metric?.attempts ?? 0), 0);

function cleanKeyStats(value: unknown): SyncLevel["keyStats"] {
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    const out: Record<string, KeyMetric> = {};
    for (const [key, raw] of Object.entries(value as Record<string, Record<string, unknown>>).slice(0, 40)) {
        if ([...key].length !== 1 || !raw || typeof raw !== "object") continue;
        const attempts = num(raw.attempts, 1e6);
        if (!attempts) continue;
        out[key] = { attempts, errors: Math.min(num(raw.errors, 1e6), attempts), latencySamples: Math.min(num(raw.latencySamples, 1e6), attempts), totalLatencyMs: num(raw.totalLatencyMs, 1e10) };
    }
    return Object.keys(out).length ? out : undefined;
}

export function cleanProgress(value: unknown): SyncProgress {
    const out: SyncProgress = {};
    if (!value || typeof value !== "object") return out;
    for (const finger of FINGERS) {
        const saved = (value as Record<string, any>)[finger];
        if (!saved || typeof saved !== "object") continue;
        const levels: SyncLevel[] = Array.from({ length: LEVELS }, (_, index) => {
            const level = Array.isArray(saved.levels) ? saved.levels[index] : undefined;
            const keyStats = cleanKeyStats(level?.keyStats);
            return { bestWPM: num(level?.bestWPM, 400), bestAccuracy: num(level?.bestAccuracy, 100), stars: Math.floor(num(level?.stars, 10)), completed: level?.completed === true, ...(keyStats ? { keyStats } : {}) };
        });
        out[finger] = { bestWPM: num(saved.bestWPM, 400), bestAccuracy: num(saved.bestAccuracy, 100), levels };
    }
    return out;
}

/** Best-of per level. Key stats are never summed (that would double count after every sync): the copy with more samples wins. */
export function mergeProgress(a: SyncProgress, b: SyncProgress): SyncProgress {
    const out: SyncProgress = {};
    for (const finger of FINGERS) {
        const x = a[finger], y = b[finger];
        if (!x || !y) { const only = x ?? y; if (only) out[finger] = only; continue; }
        out[finger] = {
            bestWPM: Math.max(x.bestWPM, y.bestWPM),
            bestAccuracy: Math.max(x.bestAccuracy, y.bestAccuracy),
            levels: x.levels.map((level, index) => {
                const other = y.levels[index];
                const keyStats = total(level.keyStats) >= total(other.keyStats) ? level.keyStats : other.keyStats;
                return {
                    bestWPM: Math.max(level.bestWPM, other.bestWPM), bestAccuracy: Math.max(level.bestAccuracy, other.bestAccuracy),
                    stars: Math.max(level.stars, other.stars), completed: level.completed || other.completed, ...(keyStats ? { keyStats } : {}),
                };
            }),
        };
    }
    return out;
}

export function cleanDoc(value: unknown): LearnDoc {
    const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    return { progress: cleanProgress(v.progress), attempts: sanitizeAttempts(v.attempts) };
}

export const mergeLearnDocs = (a: LearnDoc, b: LearnDoc): LearnDoc => ({ progress: mergeProgress(a.progress, b.progress), attempts: mergeAttempts(a.attempts, b.attempts) });

/** True when `merged` has nothing the `base` side lacks, so a push is unnecessary. */
export const sameDoc = (a: LearnDoc, b: LearnDoc): boolean => JSON.stringify(a) === JSON.stringify(b);
