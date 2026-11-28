import { persistentAtom } from "@nanostores/persistent";
import { MAX_ATTEMPTS, mergeAttempts, newAttemptId, sanitizeAttempts, type LearnAttempt } from "@/lib/learn/attempts";

/**
 * Every finished lesson drill, saved on this device for everyone. Charts and the review schedule are Pro,
 * but recording for everyone means an upgrade starts with real history. Separate from `learn-progress`.
 */
export const $learnAttempts = persistentAtom<LearnAttempt[]>("learn-attempts", [], {
    encode: JSON.stringify,
    decode: value => { try { return sanitizeAttempts(JSON.parse(value)); } catch { return []; } },
});

export type NewAttempt = Omit<LearnAttempt, "id" | "at"> & { id?: string; at?: number };

export function recordLearnAttempt(attempt: NewAttempt): LearnAttempt {
    const saved: LearnAttempt = { ...attempt, id: attempt.id ?? newAttemptId(), at: attempt.at ?? Date.now() };
    $learnAttempts.set(mergeAttempts($learnAttempts.get(), [saved], MAX_ATTEMPTS));
    return saved;
}
export const clearLearnAttempts = () => $learnAttempts.set([]);
