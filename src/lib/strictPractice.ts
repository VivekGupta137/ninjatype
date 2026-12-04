export type StrictFailure = "error" | "accuracy";
export type StrictOptions = { stopOnError: boolean; accuracy: number; noBackspace: boolean; seconds: number; words: number };

/** Keystrokes before the accuracy minimum applies, so one early typo cannot end the run. */
export const ACCURACY_SAMPLE = 20;

export const NO_CHALLENGE: StrictOptions = { stopOnError: false, accuracy: 0, noBackspace: false, seconds: 0, words: 0 };
export const isStrict = ({ stopOnError, accuracy, noBackspace }: StrictOptions) => stopOnError || accuracy > 0 || noBackspace;

export function readChallengeNumber(value: string, min: number, max: number): number | null {
    if (!/^\d+$/.test(value)) return null;
    const n = Number(value);
    return n >= min && n <= max ? n : null;
}

export function effectiveChallenge(config: {
    stopOnError: string; noBackspace: string; accuracyLock: string; customSeconds: string; customWords: string;
}, active: boolean): StrictOptions {
    if (!active) return NO_CHALLENGE;
    return {
        stopOnError: config.stopOnError === "on",
        noBackspace: config.noBackspace === "on",
        accuracy: readChallengeNumber(config.accuracyLock, 1, 100) ?? 0,
        seconds: readChallengeNumber(config.customSeconds, 5, 3600) ?? 0,
        words: readChallengeNumber(config.customWords, 5, 1000) ?? 0,
    };
}

/** Compare logical text order, not keycodes or visual direction. Re-entered characters count as new attempts. */
export function evaluateStrictEdit(options: StrictOptions, previous: string, next: string, target: string, attempted: number, errors: number) {
    if (options.noBackspace && !next.startsWith(previous)) return { blocked: true, attempted, errors, failure: null };
    const before = Array.from(previous.normalize("NFC"));
    const after = Array.from(next.normalize("NFC"));
    const expected = Array.from(target.normalize("NFC"));
    let start = 0;
    while (start < before.length && start < after.length && before[start] === after[start]) start++;
    let failure: StrictFailure | null = null;
    for (let i = start; i < after.length; i++) {
        attempted++;
        const wrong = after[i] !== expected[i];
        if (wrong) errors++;
        if (wrong && options.stopOnError) { failure = "error"; break; }
        if (options.accuracy && attempted >= ACCURACY_SAMPLE && (attempted - errors) * 100 < options.accuracy * attempted) { failure = "accuracy"; break; }
    }
    return { blocked: false, attempted, errors, failure };
}
