import type { LearnKeyMetrics } from "../learnKeyFeedback";

/** One finished lesson drill. Pure helpers shared by the browser store and the account API (no `@/` imports). */
export type AttemptFinger = "pointer" | "middle" | "ring" | "pinky" | "custom";
export type AttemptMode = "letters" | "words";
export interface LearnAttempt {
    id: string;
    finger: AttemptFinger;
    /** 1 to 3 for finger lessons, 0 for custom lessons. */
    level: number;
    mode: AttemptMode;
    wpm: number;
    accuracy: number;
    stars: number;
    /** Epoch ms. */
    at: number;
    /** Per-key results for this drill only (never merged), for before-and-after key trends. */
    keys?: LearnKeyMetrics;
}

export const MAX_ATTEMPTS = 300;
const FINGERS: readonly string[] = ["pointer", "middle", "ring", "pinky", "custom"];
const num = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : null;

export const newAttemptId = (): string => `la-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const sanitizeKeys = (value: unknown): LearnKeyMetrics | undefined => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    const out: LearnKeyMetrics = {};
    for (const [key, metric] of Object.entries(value as Record<string, Record<string, unknown>>).slice(0, 40)) {
        if ([...key].length !== 1 || !metric || typeof metric !== "object") continue;
        const attempts = num(metric.attempts, 10_000), errors = num(metric.errors, 10_000), latencySamples = num(metric.latencySamples, 10_000), totalLatencyMs = num(metric.totalLatencyMs, 1e8);
        if (attempts === null || errors === null || latencySamples === null || totalLatencyMs === null || !attempts) continue;
        out[key] = { attempts, errors: Math.min(errors, attempts), latencySamples: Math.min(latencySamples, attempts), totalLatencyMs };
    }
    return Object.keys(out).length ? out : undefined;
};

export function sanitizeAttempt(value: unknown): LearnAttempt | null {
    if (!value || typeof value !== "object") return null;
    const v = value as Record<string, unknown>;
    if (typeof v.id !== "string" || !v.id || v.id.length > 60) return null;
    if (typeof v.finger !== "string" || !FINGERS.includes(v.finger)) return null;
    const level = num(v.level, 3), wpm = num(v.wpm, 400), accuracy = num(v.accuracy, 100), stars = num(v.stars, 10), at = num(v.at, 8.64e15);
    if (level === null || wpm === null || accuracy === null || stars === null || at === null || !at) return null;
    const keys = sanitizeKeys(v.keys);
    return {
        id: v.id, finger: v.finger as AttemptFinger, level: Math.floor(level), mode: v.mode === "words" ? "words" : "letters",
        wpm, accuracy, stars: Math.floor(stars), at, ...(keys ? { keys } : {}),
    };
}

export const sanitizeAttempts = (value: unknown, max = MAX_ATTEMPTS): LearnAttempt[] =>
    mergeAttempts([], Array.isArray(value) ? value.map(sanitizeAttempt).filter((a): a is LearnAttempt => a !== null) : [], max);

/** Union by id, newest first, capped. Attempts never change after they are saved, so either copy is the same. */
export function mergeAttempts(a: LearnAttempt[], b: LearnAttempt[], max = MAX_ATTEMPTS): LearnAttempt[] {
    const byId = new Map<string, LearnAttempt>();
    for (const attempt of [...b, ...a]) byId.set(attempt.id, attempt);
    return [...byId.values()].sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1)).slice(0, max);
}
