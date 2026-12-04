import { getAllFingers, type FingerType } from "@/constants/fingerKeys";
import { fingerKeysFor, fingerNamesFor, fingerHrefFor, tr, type LearnLocale } from "@/lib/learnLocale";
import { TEST_DURATIONS } from "@/constants/testDurations";
import { PASSAGE_TYPES, QUOTE_TYPES, WORD_TYPES } from "@/constants/wordTypes";
import type { PassageSource } from "@/constants/passages";
import type { Config } from "@/store/config";
import type { TypingSession } from "@/store/history";
import type { KeyMetric } from "./keypressStats";
import { readChallengeNumber, type StrictOptions } from "./strictPractice";

/** Only test settings are restored; appearance and chart preferences stay untouched. */
export type PracticeSettings =
    | { mode: "time"; countdownTime: string; customSeconds?: string; dictionary: Config["dictionary"] }
    | { mode: "words"; maxWordCount: string; customWords?: string; dictionary: Config["dictionary"] }
    | { mode: "quotes"; quotes: Config["quotes"] }
    | { mode: "passages"; passages: PassageSource };

export function capturePracticeSettings(config: Pick<Config, "mode" | "quotes" | "maxWordCount" | "countdownTime" | "dictionary">, challenge?: StrictOptions, passages: PassageSource = "passages-en"): PracticeSettings {
    if (config.mode === "quotes") return { mode: "quotes", quotes: config.quotes };
    if (config.mode === "passages") return { mode: "passages", passages };
    if (config.mode === "words") return { mode: "words", maxWordCount: config.maxWordCount, dictionary: config.dictionary, ...(challenge?.words ? { customWords: String(challenge.words) } : {}) };
    return { mode: "time", countdownTime: config.countdownTime, dictionary: config.dictionary, ...(challenge?.seconds ? { customSeconds: String(challenge.seconds) } : {}) };
}

/** Browser history may be old or malformed. Never infer word counts from WPM/duration. */
export function readPracticeSettings(value: unknown): PracticeSettings | null {
    if (!value || typeof value !== "object") return null;
    const item = value as Record<string, unknown>;
    if (item.mode === "quotes" && typeof item.quotes === "string" && Object.hasOwn(QUOTE_TYPES, item.quotes)) {
        return { mode: "quotes", quotes: item.quotes as Config["quotes"] };
    }
    if (item.mode === "passages" && typeof item.passages === "string" && Object.hasOwn(PASSAGE_TYPES, item.passages)) {
        return { mode: "passages", passages: item.passages as PassageSource };
    }
    if (typeof item.dictionary !== "string" || !Object.hasOwn(WORD_TYPES, item.dictionary)) return null;
    const dictionary = item.dictionary as Config["dictionary"];
    if (item.mode === "time" && TEST_DURATIONS.some(option => option.label === item.countdownTime)) {
        return { mode: "time", countdownTime: item.countdownTime as string, dictionary, ...(typeof item.customSeconds === "string" && readChallengeNumber(item.customSeconds, 5, 3600) !== null ? { customSeconds: item.customSeconds } : {}) };
    }
    if (item.mode === "words" && ["10", "25", "50", "100", "150"].includes(String(item.maxWordCount)) && typeof item.maxWordCount === "string") {
        return { mode: "words", maxWordCount: item.maxWordCount, dictionary, ...(typeof item.customWords === "string" && readChallengeNumber(item.customWords, 5, 1000) !== null ? { customWords: item.customWords } : {}) };
    }
    return null;
}

export function settingsLabel(settings: PracticeSettings): string {
    if (settings.mode === "quotes") return `${QUOTE_TYPES[settings.quotes].label} quotes`;
    if (settings.mode === "passages") return PASSAGE_TYPES[settings.passages].label;
    const length = settings.mode === "time" ? (settings.customSeconds ? `${settings.customSeconds}s` : settings.countdownTime) : `${settings.customWords ?? settings.maxWordCount} words`;
    return `${length} · ${WORD_TYPES[settings.dictionary].label}`;
}

export function samePracticeSettings(a: unknown, b: unknown): boolean {
    const left = readPracticeSettings(a);
    const right = readPracticeSettings(b);
    return !!left && !!right && JSON.stringify(left) === JSON.stringify(right);
}

export function isUsableSession(session: TypingSession): boolean {
    return !!session && Number.isFinite(session.timestamp) && session.timestamp > 0 &&
        Number.isFinite(session.wpm) && session.wpm > 0 &&
        Number.isFinite(session.accuracy) && session.accuracy >= 0 && session.accuracy <= 100 &&
        Number.isFinite(session.duration) && session.duration > 0;
}

export function latestPracticeSession(sessions: TypingSession[]): TypingSession | null {
    return sessions.filter(session => isUsableSession(session) &&
        ["time", "words", "quotes", "passages"].includes(session.mode))
        .sort((a, b) => b.timestamp - a.timestamp)[0] ?? null;
}

/** Compare only captured, matching settings, never unknown legacy test lengths. */
export function practiceComparison(current: TypingSession, sessions: TypingSession[]) {
    const previous = sessions.filter(session => isUsableSession(session) && session.timestamp < current.timestamp &&
        (!current.id || session.id !== current.id) && samePracticeSettings(current.practiceSettings, session.practiceSettings))
        .sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
    if (!previous.length) return null;
    const averageWpm = Math.round(previous.reduce((sum, session) => sum + session.wpm, 0) / previous.length);
    const averageAccuracy = Math.round(previous.reduce((sum, session) => sum + session.accuracy, 0) / previous.length);
    return { count: previous.length, averageWpm, averageAccuracy };
}

export type PracticeRecommendation = { title: string; reason: string; label: string; href?: string };

export function recommendPractice(session: TypingSession, keys: Record<string, KeyMetric>, locale: LearnLocale = "en"): PracticeRecommendation {
    if (session.duration < 10) return {
        title: tr(locale, "Build a longer baseline", "Baue eine längere Basis auf"),
        reason: tr(locale, "This short attempt is a starting point. Try a full minute at a comfortable pace before drawing conclusions.", "Dieser kurze Versuch ist ein Startpunkt. Tippe eine volle Minute in angenehmem Tempo, bevor du Schlüsse ziehst."),
        label: tr(locale, "Try a one-minute test", "Ein-Minuten-Test probieren"),
    };
    const fingerKeys = fingerKeysFor(locale);
    const key = Object.entries(keys)
        .filter(([key, metric]) => metric.expected >= 5 && metric.errors >= 2 && metric.errors <= metric.expected &&
            getAllFingers().some(finger => fingerKeys[finger].includes(key)))
        .sort((a, b) => b[1].errors / b[1].expected - a[1].errors / a[1].expected || b[1].errors - a[1].errors)[0];
    if (key) {
        const [letter, metric] = key;
        const finger = getAllFingers().find(finger => fingerKeys[finger].includes(letter))!;
        const fingerName = fingerNamesFor(locale)[finger].toLowerCase();
        return {
            title: tr(locale, `Give ${letter.toUpperCase()} a little practice`, `Gib ${letter.toUpperCase()} ein wenig Übung`),
            reason: tr(locale,
                `${metric.errors} of ${metric.expected} recorded attempts at ${letter.toUpperCase()} were errors. Try the ${fingerName} lessons and work toward that reach as levels unlock. One test is a clue, not a diagnosis.`,
                `${metric.errors} von ${metric.expected} aufgezeichneten Versuchen bei ${letter.toUpperCase()} waren Fehler. Probiere die ${fingerName}-Lektionen und arbeite auf diesen Griff zu. Ein Test ist ein Hinweis, keine Diagnose.`),
            label: tr(locale, `Practise ${fingerName} keys`, `${fingerName} üben`),
            href: fingerHrefFor(locale, finger),
        };
    }
    if (session.accuracy < 97) return {
        title: tr(locale, "Choose accuracy over a faster score", "Wähle Genauigkeit statt Punktejagd"),
        reason: tr(locale, `You finished at ${session.accuracy}% accuracy. Repeat these settings a little slower and aim for 97%—a practice target, not a pass mark.`, `Du hast mit ${session.accuracy} % Genauigkeit abgeschlossen. Wiederhole diese Einstellungen etwas langsamer und ziele auf 97 % — ein Übungsziel, keine Bestnote.`),
        label: tr(locale, "Practise with these settings", "Mit diesen Einstellungen üben"),
    };
    return {
        title: tr(locale, "Take your control into a pace challenge", "Nutze deine Kontrolle für ein Tempo-Duell"),
        reason: tr(locale, "You finished at 97% accuracy or better. Try Ghost Race against your saved pace, keeping accuracy ahead of finishing position.", "Du hast 97 % Genauigkeit oder besser erreicht. Probiere Ghost Race gegen dein gespeichertes Tempo und behalte die Genauigkeit vor der Platzierung."),
        label: tr(locale, "Try Ghost Race", "Ghost Race probieren"),
        href: "/ghost-race/",
    };
}

/** Local calendar days, not UTC dates or rolling 24-hour windows. */
export function localDayKey(date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Only completed, scored practice from history counts, not a page visit or simulator. */
export function qualifiesForPractice(session: TypingSession): boolean {
    return isUsableSession(session) && ["time", "words", "quotes", "passages", "multiplayer", "custom"].includes(session.mode) &&
        session.accuracy > 0 && (session.correctWpm === undefined ||
            (Number.isFinite(session.correctWpm) && session.correctWpm > 0));
}

/** Validate dates from browser storage without accepting rollover dates such as Feb 30. */
export function isCalendarDay(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T12:00:00`);
    return Number.isFinite(date.getTime()) && localDayKey(date) === value;
}

/** Keep a tiny date ledger so trimming detailed sessions cannot break a streak. */
export function collectPracticeDays(sessions: TypingSession[], saved: unknown = []): string[] {
    const days = new Set<string>(Array.isArray(saved) ? saved.filter(isCalendarDay) : []);
    for (const session of sessions) {
        if (!qualifiesForPractice(session)) continue;
        // Preserve dates already credited by the retired challenge; new sessions use completion date.
        const day = isCalendarDay(session.dailyChallengeDay)
            ? session.dailyChallengeDay : localDayKey(new Date(session.timestamp));
        if (isCalendarDay(day)) days.add(day);
    }
    return [...days].sort();
}

/** Calendar ordinals avoid treating a 23/25-hour DST day as a partial day. */
const calendarOrdinal = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/** Earn one per practice day; lose one per fully missed day, never below zero. */
export function practiceStreaks(sessions: TypingSession[], date = new Date(), savedDays?: unknown): { current: number; best: number } {
    const today = localDayKey(date);
    let current = 0;
    let best = 0;
    let previous: number | undefined;
    for (const day of collectPracticeDays(sessions, savedDays)) {
        if (day > today) continue;
        const ordinal = calendarOrdinal(day);
        if (previous !== undefined) current = Math.max(0, current - (ordinal - previous - 1));
        current++;
        best = Math.max(best, current);
        previous = ordinal;
    }
    // Leave today open for practice, even if its first session hasn't happened yet.
    if (previous !== undefined) current = Math.max(0, current - Math.max(0, calendarOrdinal(today) - previous - 1));
    return { current, best };
}

export function dailyStreak(sessions: TypingSession[], date = new Date(), savedDays?: unknown): number {
    return practiceStreaks(sessions, date, savedDays).current;
}

