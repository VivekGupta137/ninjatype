import { TEACHER_LIMITS, type Challenge, type ChallengeInput, type ChallengeKind, type ChallengePayload, type StudentChallenge } from "./types";
import { checkDraft, countWords, type CustomRun } from "@/lib/customMaterial";

/** Pure logic for teacher challenges: building the locked text, judging results, grouping, validating the builder form. */

export const CHALLENGE_SOURCE = "challenge";
export const MIN_SECONDS = 10;
export const MAX_SECONDS = 300;
export const MIN_WORDS = 5;
export const MAX_WORDS = 200;
/** A generous upper bound so a fast typist never runs out of words in a timed challenge. */
const TIMED_WORDS_PER_SECOND = 4;

export type StudentChallengeGroups = { todo: StudentChallenge[]; overdue: StudentChallenge[]; done: StudentChallenge[] };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const byDue = (a: StudentChallenge, b: StudentChallenge) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity);

/** Group the student's list as To do / Overdue / Done, soonest due first. */
export function groupStudentChallenges(list: StudentChallenge[]): StudentChallengeGroups {
    return {
        todo: list.filter(c => c.state === "todo").sort(byDue),
        overdue: list.filter(c => c.state === "overdue").sort(byDue),
        done: list.filter(c => c.state === "done").sort((a, b) => (b.dueAt ?? 0) - (a.dueAt ?? 0)),
    };
}

/** Pick `count` words (with repeats if the list is short) using `random` in [0,1). */
export function pickWords(list: string[], count: number, random: () => number = Math.random): string[] {
    const pool = list.filter(w => typeof w === "string" && w.trim());
    if (!pool.length) return [];
    return Array.from({ length: Math.max(0, count) }, () => pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))].trim());
}

export function timedWordCount(seconds: number): number {
    return Math.ceil(clamp(seconds, MIN_SECONDS, MAX_SECONDS) * TIMED_WORDS_PER_SECOND) + 20;
}

export type ChallengeMaterial = { sentence: string; words: number; timeLimit?: number };

/**
 * The exact passage a student types. text: the teacher's text; words: a random draw; time: a long draw ended by the timer.
 * Returns null when the challenge cannot be run (empty text, or no word list for words/time).
 */
export function buildChallengeMaterial(c: Pick<StudentChallenge, "kind" | "payload">, wordList: string[] | null, random: () => number = Math.random): ChallengeMaterial | null {
    const p = c.payload;
    if (c.kind === "text") {
        const check = checkDraft(p.text ?? "");
        return check.ok ? { sentence: check.text, words: countWords(check.text) } : null;
    }
    if (!wordList?.length) return null;
    if (c.kind === "words") {
        const words = pickWords(wordList, clamp(Math.round(p.wordCount ?? 25), MIN_WORDS, MAX_WORDS), random);
        return words.length ? { sentence: words.join(" "), words: words.length } : null;
    }
    const seconds = clamp(Math.round(p.seconds ?? 30), MIN_SECONDS, MAX_SECONDS);
    const words = pickWords(wordList, timedWordCount(seconds), random);
    return words.length ? { sentence: words.join(" "), words: words.length, timeLimit: seconds } : null;
}

/** The custom-run description handed to the keyboard (source "challenge" is saved on the session). */
export function challengeRun(c: Pick<StudentChallenge, "id" | "title">, material: ChallengeMaterial): CustomRun {
    return {
        materialId: `challenge:${c.id}`, title: c.title, mode: "whole", section: 0, totalSections: 1,
        sentence: material.sentence, words: material.words, lowercase: false,
        source: CHALLENGE_SOURCE, ...(material.timeLimit ? { timeLimit: material.timeLimit } : {}),
    };
}

export type TargetVerdict = { wpmMet: boolean | null; accuracyMet: boolean | null; met: boolean; summary: string };

/** Compare a result with the targets. A challenge with no targets is met by finishing. */
export function judgeResult(c: Pick<StudentChallenge, "targetWpm" | "targetAccuracy">, result: { wpm: number; accuracy: number }): TargetVerdict {
    const wpmMet = c.targetWpm == null ? null : result.wpm >= c.targetWpm;
    const accuracyMet = c.targetAccuracy == null ? null : result.accuracy >= c.targetAccuracy;
    const met = wpmMet !== false && accuracyMet !== false;
    const parts: string[] = [];
    if (wpmMet !== null) parts.push(`Speed ${wpmMet ? "met" : "not met"} (${Math.round(result.wpm)} of ${c.targetWpm} WPM)`);
    if (accuracyMet !== null) parts.push(`Accuracy ${accuracyMet ? "met" : "not met"} (${Math.round(result.accuracy)}% of ${c.targetAccuracy}%)`);
    return { wpmMet, accuracyMet, met, summary: parts.length ? parts.join(". ") + "." : "Challenge completed." };
}

export function targetsLabel(c: Pick<StudentChallenge, "targetWpm" | "targetAccuracy">): string {
    const parts: string[] = [];
    if (c.targetWpm != null) parts.push(`${c.targetWpm}+ WPM`);
    if (c.targetAccuracy != null) parts.push(`${c.targetAccuracy}%+ accuracy`);
    return parts.length ? parts.join(", ") : "No target";
}

export function kindLabel(kind: ChallengeKind): string {
    return kind === "text" ? "Exact text" : kind === "words" ? "Random words" : "Timed";
}

/** "Due Mar 4" / "Due today" / "Overdue since Mar 4" / "No due date". */
export function dueLabel(dueAt: number | null, now = Date.now()): string {
    if (dueAt == null) return "No due date";
    const date = new Date(dueAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    if (dueAt < now) return `Overdue since ${date}`;
    return new Date(dueAt).toDateString() === new Date(now).toDateString() ? "Due today" : `Due ${date}`;
}

/** `<input type="date">` value (local) <-> end-of-day epoch ms. */
export function dueToInput(dueAt: number | null): string {
    if (dueAt == null) return "";
    const d = new Date(dueAt);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function inputToDue(value: string): number | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) return null;
    const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999).getTime();
    return Number.isFinite(t) ? t : null;
}

/** Builder form state; strings so inputs stay editable. */
export type ChallengeDraft = {
    title: string; instructions: string; kind: ChallengeKind;
    text: string; dictionary: string; wordCount: string; seconds: string;
    targetWpm: string; targetAccuracy: string; due: string;
    audience: "all" | "selected"; targetLinkIds: string[];
};

export const emptyDraft = (): ChallengeDraft => ({
    title: "", instructions: "", kind: "text", text: "", dictionary: "1k", wordCount: "25", seconds: "30",
    targetWpm: "", targetAccuracy: "", due: "", audience: "all", targetLinkIds: [],
});

export function draftFromChallenge(c: Challenge): ChallengeDraft {
    return {
        title: c.title, instructions: c.instructions, kind: c.kind,
        text: c.payload.text ?? "", dictionary: c.payload.dictionary ?? "1k", wordCount: String(c.payload.wordCount ?? 25), seconds: String(c.payload.seconds ?? 30),
        targetWpm: c.targetWpm == null ? "" : String(c.targetWpm), targetAccuracy: c.targetAccuracy == null ? "" : String(c.targetAccuracy),
        due: dueToInput(c.dueAt), audience: c.audience, targetLinkIds: [...c.targetLinkIds],
    };
}

export type DraftErrors = Partial<Record<"title" | "text" | "wordCount" | "seconds" | "targetWpm" | "targetAccuracy" | "audience", string>>;

const wholeNumber = (v: string) => (/^\s*\d+\s*$/.test(v) ? Number(v) : NaN);

/** Validate the form and build the API input. `errors` is empty when `input` is set. */
export function validateDraft(d: ChallengeDraft, status: "draft" | "active"): { input: ChallengeInput | null; errors: DraftErrors } {
    const errors: DraftErrors = {};
    const title = d.title.trim();
    if (!title) errors.title = "Give the challenge a title.";
    else if (title.length > TEACHER_LIMITS.challengeTitleMax) errors.title = `Keep the title under ${TEACHER_LIMITS.challengeTitleMax} characters.`;
    const payload: ChallengePayload = {};
    if (d.kind === "text") {
        const check = checkDraft(d.text);
        if (!check.ok) errors.text = check.error === "empty" ? "Add the text students should type." : "That text is too long.";
        else if (check.text.length > TEACHER_LIMITS.challengeTextMax) errors.text = `Keep the text under ${TEACHER_LIMITS.challengeTextMax} characters.`;
        else payload.text = check.text;
    } else {
        payload.dictionary = d.dictionary;
        if (d.kind === "words") {
            const n = wholeNumber(d.wordCount);
            if (!(n >= MIN_WORDS && n <= MAX_WORDS)) errors.wordCount = `Choose ${MIN_WORDS} to ${MAX_WORDS} words.`;
            else payload.wordCount = n;
        } else {
            const n = wholeNumber(d.seconds);
            if (!(n >= MIN_SECONDS && n <= MAX_SECONDS)) errors.seconds = `Choose ${MIN_SECONDS} to ${MAX_SECONDS} seconds.`;
            else payload.seconds = n;
        }
    }
    let targetWpm: number | null = null;
    if (d.targetWpm.trim()) { const n = wholeNumber(d.targetWpm); if (!(n >= 1 && n <= 300)) errors.targetWpm = "Use a speed from 1 to 300 WPM."; else targetWpm = n; }
    let targetAccuracy: number | null = null;
    if (d.targetAccuracy.trim()) { const n = wholeNumber(d.targetAccuracy); if (!(n >= 1 && n <= 100)) errors.targetAccuracy = "Use an accuracy from 1 to 100%."; else targetAccuracy = n; }
    if (d.audience === "selected" && d.targetLinkIds.length === 0) errors.audience = "Pick at least one student, or choose All students.";
    if (Object.keys(errors).length) return { input: null, errors };
    return {
        errors,
        input: {
            title, instructions: d.instructions.trim(), kind: d.kind, payload, targetWpm, targetAccuracy, dueAt: inputToDue(d.due),
            audience: d.audience, targetLinkIds: d.audience === "selected" ? [...d.targetLinkIds] : [], status,
        },
    };
}

export type CompletionState = "done" | "met" | "waiting";
export const completionCount = (results: { completed: boolean }[]) => ({ done: results.filter(r => r.completed).length, total: results.length });

/** Run `send`, retrying with a growing delay; resolves true on success, false after all attempts fail. */
export async function sendWithRetry(send: () => Promise<unknown>, attempts = 3, delayMs = 800, sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))): Promise<boolean> {
    for (let i = 0; i < attempts; i++) {
        try { await send(); return true; } catch { if (i < attempts - 1) await sleep(delayMs * (i + 1)); }
    }
    return false;
}
