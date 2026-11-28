import type { LearnAttempt } from "./attempts";

const DAY = 86_400_000;
/** Days to wait after the 1st, 2nd, 3rd and later retention check. */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 21] as const;
const PASS_STARS = 10;
const PASS_ACCURACY = 95;

export interface DueLevel {
    finger: Exclude<LearnAttempt["finger"], "custom">;
    level: number;
    /** How many spaced checks you have passed so far. */
    checks: number;
    dueAt: number;
    /** Whole days past the due date. */
    overdueDays: number;
    lastPassAt: number;
}

const passed = (attempt: LearnAttempt) => attempt.finger !== "custom" && attempt.stars >= PASS_STARS && attempt.accuracy >= PASS_ACCURACY;

/**
 * Completed levels come back at growing intervals. A check counts when it passes and is at least a day after the
 * previous counted pass, so retaking a level five times in one evening is one check. A failed check changes nothing:
 * the level simply stays due until you pass it.
 */
export function dueLevels(attempts: LearnAttempt[], now = Date.now()): DueLevel[] {
    const byLevel = new Map<string, LearnAttempt[]>();
    for (const attempt of attempts) {
        if (!passed(attempt)) continue;
        const key = `${attempt.finger}:${attempt.level}`;
        byLevel.set(key, [...(byLevel.get(key) ?? []), attempt]);
    }
    const due: DueLevel[] = [];
    for (const list of byLevel.values()) {
        const sorted = [...list].sort((a, b) => a.at - b.at);
        let checks = 0, counted = sorted[0].at;
        for (const attempt of sorted.slice(1)) {
            if (attempt.at - counted >= DAY) { checks++; counted = attempt.at; }
        }
        const wait = REVIEW_INTERVALS_DAYS[Math.min(checks, REVIEW_INTERVALS_DAYS.length - 1)] * DAY;
        const dueAt = counted + wait;
        if (dueAt > now) continue;
        due.push({ finger: sorted[0].finger as DueLevel["finger"], level: sorted[0].level, checks, dueAt, overdueDays: Math.floor((now - dueAt) / DAY), lastPassAt: counted });
    }
    const order = ["pointer", "middle", "ring", "pinky"];
    return due.sort((a, b) => b.overdueDays - a.overdueDays || order.indexOf(a.finger) - order.indexOf(b.finger) || a.level - b.level);
}
