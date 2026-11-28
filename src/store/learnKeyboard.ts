import { effect } from 'nanostores';
import { KBTYPINGSTATE } from '@/constants/keyboardState';
import type { FingerType } from '@/constants/fingerKeys';
import { fingerLevelFor, generateDrillSentence, clientLocale, type LearnLocale } from '@/lib/learnLocale';
import { getStarRating } from '@/constants/badges';
import { generateSentenceFromKeys } from '@/constants/fingerLessons';
import { buildLevelWordDrill } from '@/lib/learn/wordDrill';
import { hashSeed, mulberry32 } from '@/lib/training/drills';
import { getCachedWordPool } from '@/lib/learn/wordPool';
import { $learnDrillMode } from './learnMode';
import { recordLearnAttempt } from './learnAttempts';
import { getFingerProgress, updateFingerProgress } from './learn';
import { recordPracticeDay } from './history';
import { getLearnSessionMetrics, resetLearnAnalytics } from './learnAnalytics';
import { captureLearnKeys, emptyLearnKeyCapture } from '@/lib/learnKeyFeedback';
import {
    $learnKbTypingState, $learnKbSentence, $learnKbTypedText,
    $learnStopwatch, $learnKeys, $learnCurrentFinger, $learnCurrentLevel,
    $learnStartedAt, $learnSessionResult, $learnKeyCapture, $learnCustom, $learnWordsFallback,
    type CustomLessonSpec,
} from './learnKeyboardState';

export {
    $learnKbState, $learnKbTypingState, $learnKbSentence, $learnKbTypedText,
    $learnStopwatch, $learnKeys, $learnCurrentFinger, $learnCurrentLevel,
    $learnStartedAt, $learnSessionResult, $learnCustom, $learnWordsFallback,
    type LearnKeyState, type CustomLessonSpec,
} from './learnKeyboardState';

const MAX_TYPING_TIME_SECONDS = 600;
effect([$learnStopwatch, $learnKbTypingState], (stopwatch, typingState) => {
    if (typeof window === 'undefined' || typingState !== KBTYPINGSTATE.TYPING || stopwatch >= MAX_TYPING_TIME_SECONDS) return;
    const timer = setTimeout(() => $learnStopwatch.set(stopwatch + 1), 1000);
    return () => clearTimeout(timer);
});

let previousCapturedText = '';
// Capture before completion saves the drill, including its final keystroke.
effect([$learnKbTypedText], typedText => {
    if (typeof window === 'undefined') return;
    if (!typedText && !$learnKbSentence.get()) {
        previousCapturedText = '';
        $learnKeyCapture.set(emptyLearnKeyCapture());
        return;
    }
    if ($learnKbTypingState.get() === KBTYPINGSTATE.COMPLETED) return;
    $learnKeyCapture.set(captureLearnKeys($learnKeyCapture.get(), previousCapturedText, typedText, $learnKbSentence.get(), performance.now()));
    previousCapturedText = typedText;
});

// Finish exactly once, using the final text rather than the last timer sample.
// A finger change cannot re-award the previous finger's completed attempt.
effect([$learnKbSentence, $learnKbTypedText], (sentence, typedText) => {
    if (typeof window === 'undefined' || !sentence || !typedText || $learnKbTypingState.get() === KBTYPINGSTATE.COMPLETED) return;
    if ($learnStartedAt.get() === null) $learnStartedAt.set(performance.now());
    if (typedText.length >= sentence.length) {
        const elapsed = (performance.now() - $learnStartedAt.get()!) / 1000;
        const metrics = getLearnSessionMetrics(sentence, typedText, elapsed);
        const finger = $learnCurrentFinger.get();
        const custom = $learnCustom.get();
        const level = $learnCurrentLevel.get();
        const keys = $learnKeyCapture.get().keys;
        const mode = custom ? custom.mode : $learnDrillMode.get();
        const valid = Number.isFinite(metrics.wpm) && Number.isFinite(metrics.accuracy);
        // A custom lesson earns stars and key feedback but never changes finger-lesson progress.
        const outcome = custom
            ? { level: 0, stars: valid ? getStarRating(metrics.wpm, metrics.accuracy)?.stars ?? 0 : 0, advanced: false, fingerCompleted: false, saved: valid }
            : updateFingerProgress(finger, metrics.wpm, metrics.accuracy, level, keys);
        $learnSessionResult.set({ ...outcome, finger: custom ? 'custom' : finger, ...metrics });
        $learnKbTypingState.set(KBTYPINGSTATE.COMPLETED);
        if (outcome.saved && elapsed > 0 && metrics.wpm > 0 && metrics.accuracy > 0) {
            recordPracticeDay();
            recordLearnAttempt({ finger: custom ? 'custom' : finger, level: custom ? 0 : level, mode, wpm: metrics.wpm, accuracy: metrics.accuracy, stars: outcome.stars, ...(Object.keys(keys).length ? { keys } : {}) });
            void import('./historySync').then(sync => sync.runSync()).catch(() => undefined);
        }
    } else if ($learnKbTypingState.get() === KBTYPINGSTATE.IDLE) {
        $learnKbTypingState.set(KBTYPINGSTATE.TYPING);
    }
});

export const startLearnPractice = (finger: FingerType, requestedLevel?: number, locale: LearnLocale = clientLocale()) => {
    const savedLevel = getFingerProgress(finger).currentLevel;
    if (requestedLevel !== undefined && (!Number.isInteger(requestedLevel) || requestedLevel < 1 || requestedLevel > savedLevel)) return;
    // Clear the old attempt before changing its finger or level.
    $learnKbSentence.set('');
    $learnKbTypedText.set('');
    $learnKbTypingState.set(KBTYPINGSTATE.IDLE);
    $learnStartedAt.set(null);
    $learnSessionResult.set(null);
    previousCapturedText = '';
    $learnKeyCapture.set(emptyLearnKeyCapture());
    $learnStopwatch.set(0);
    resetLearnAnalytics();
    const level = requestedLevel ?? savedLevel;
    $learnCurrentFinger.set(finger);
    $learnCurrentLevel.set(level);
    const levelKeys = fingerLevelFor(locale, finger, level).keys;
    $learnKeys.set(levelKeys.map(key => ({ key, active: true })));
    $learnCustom.set(null);
    // Words mode needs the word list loaded first (`loadWordPool`); until then, or when too few words match, use letter groups.
    const pool = $learnDrillMode.get() === 'words' ? getCachedWordPool(locale) : null;
    const words = pool ? buildLevelWordDrill(levelKeys, pool, `${finger}:${level}:${Date.now()}:${Math.random()}`) : null;
    $learnWordsFallback.set($learnDrillMode.get() === 'words' && !words);
    $learnKbSentence.set(words ?? generateDrillSentence(locale, finger, level));
};

/** Pro custom lesson: your keys or your words, no effect on finger-lesson progress. */
export const startLearnCustom = (spec: CustomLessonSpec, pool: string[] | null = null) => {
    $learnKbSentence.set('');
    $learnKbTypedText.set('');
    $learnKbTypingState.set(KBTYPINGSTATE.IDLE);
    $learnStartedAt.set(null);
    $learnSessionResult.set(null);
    previousCapturedText = '';
    $learnKeyCapture.set(emptyLearnKeyCapture());
    $learnStopwatch.set(0);
    resetLearnAnalytics();
    $learnCurrentLevel.set(0);
    $learnKeys.set(spec.keys.map(key => ({ key, active: true })));
    $learnCustom.set(spec);
    const seed = `custom:${Date.now()}:${Math.random()}`;
    $learnWordsFallback.set(false);
    $learnKbSentence.set(buildCustomSentence(spec, pool, seed));
};

export const buildCustomSentence = (spec: CustomLessonSpec, pool: string[] | null, seed: string): string => {
    const length = Math.max(5, Math.min(60, spec.length));
    if (spec.words?.length) {
        // Your own words, shuffled and cycled so a short list still fills the drill.
        const rand = mulberry32(hashSeed(seed));
        const out: string[] = [];
        while (out.length < length) {
            const round = [...spec.words];
            for (let i = round.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [round[i], round[j]] = [round[j], round[i]]; }
            if (round.length > 1 && round[0] === out[out.length - 1]) round.push(round.shift() as string);
            out.push(...round);
        }
        return out.slice(0, length).join(' ');
    }
    const words: string[] = [];
    for (let chunk = 0; words.length < length; chunk++) {
        const text = spec.mode === 'words' && pool ? buildLevelWordDrill(spec.keys, pool, `${seed}:${chunk}`) : null;
        words.push(...(text ?? generateSentenceFromKeys(spec.keys)).split(' '));
    }
    return words.slice(0, length).join(' ');
};
