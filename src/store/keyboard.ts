import { words1k } from "@/constants/words1k";
import { atom, computed, effect } from "nanostores";
import { $config } from "./config";
import { $customRun } from "./customRun";
import { initialWindowCount, nextWindowCount, windowedSentence } from "@/lib/customMaterial";
import { createSentenceFromQuotes, createSentenceFromWords, genOneWord, pickQuote } from "@/util/sentence";
import { passageSourceFor } from "@/constants/passages";
import { clientLocale } from "@/lib/appLocale";
import { KBSTATE, KBTYPINGSTATE } from "@/constants/keyboardState";
import { toMillis } from "@/util/utilities";
import { $account } from "./account";
import { cachedPro } from "./customThemes";
import { entitlementFor, FEATURES } from "@/lib/entitlements";
import { effectiveChallenge, NO_CHALLENGE, type StrictFailure } from "@/lib/strictPractice";
import { createFetcherStore, type FetchWordListType, type QuoteType } from "./fetcher";

export const $kbSentence = atom<string>("");
export const $kbTypedText = atom<string>("");

export const $kbState = atom<KBSTATE>(KBSTATE.LOADING);
export const $kbTypingState = atom<KBTYPINGSTATE>(KBTYPINGSTATE.IDLE);

export const $countdownTimer = atom<number>(0);
export const $stopwatch = atom<number>(0); // seconds elapsed (0.2s resolution)

const $fetchDictionaryKey = atom<string>('1k');
// Astro dev requires a trailing slash; Pages serves the generated extensionless file.
export const $wordListFetched = createFetcherStore<FetchWordListType>(['/api/words/', $fetchDictionaryKey, import.meta.env.DEV ? '/' : '']);
export const $wordList = atom<FetchWordListType | null>(null);
/** The book passage being typed (Passages mode), for the credit line. */
export const $kbPassage = atom<QuoteType | null>(null);

/** Swap in a different book passage (Passages mode) without changing settings. */
export function nextPassage() {
    const list = $wordList.get();
    if (list?.type !== "quotelist" || !list.quotes[0]?.book) return;
    const current = $kbPassage.get();
    const others = list.quotes.filter(item => item.quote !== current?.quote);
    const passage = others[Math.floor(Math.random() * others.length)] ?? current;
    if (!passage) return;
    $kbPassage.set(passage);
    $kbTypingState.set(KBTYPINGSTATE.IDLE);
    $kbTypedText.set("");
    $kbSentence.set(passage.quote);
}

export const $runChallenge = atom(NO_CHALLENGE);
export const $strictFailure = atom<{ reason: StrictFailure; accuracy: number; errors: number } | null>(null);

function challengeForCurrentTest(config: ReturnType<typeof $config.get>) {
    const access = entitlementFor("strictModes", $account.get(), cachedPro());
    return effectiveChallenge(config, access.enabled && access.pro && !$customRun.get());
}

if (FEATURES.strictModes.enabled) {
    // Refresh the next test on an entitlement change, without interrupting live input.
    $account.listen(() => {
        if ($kbTypingState.get() !== KBTYPINGSTATE.IDLE || $customRun.get()) return;
        const next = challengeForCurrentTest($config.get());
        if (JSON.stringify(next) !== JSON.stringify($runChallenge.get())) $config.set({ ...$config.get() });
    });
}

export const MAX_TYPING_TIME_SECONDS = 300; // 5 minutes

/** Analytics / WPM sampling cadence */
export const ANALYTICS_SAMPLE_INTERVAL_S = 0.2;
export const ANALYTICS_SAMPLE_INTERVAL_MS = 200;

export const $kbTypedWords = computed($kbTypedText, (typedText) => {
    const words = typedText.trim().split(" ");
    return words.filter(Boolean);
});

export const $kbSentenceWords = computed($kbSentence, (sentence) => {
    const words = sentence.trim().split(" ");
    return words.filter(Boolean);
});

effect([$wordListFetched], ({data, loading}) => {
    if (data && data.length > 0) {
        $wordList.set(data);
    }
    if (loading) {
        $kbState.set(KBSTATE.LOADING);
    } else {
        $kbState.set(KBSTATE.NOT_FOCUSSED);
    }
});


effect([$kbSentence, $kbTypedText, $config], (kbSentence, kbTypedText, config) => {
    if($kbState.get() === KBSTATE.LOADING) return;
    // Your own material is a fixed passage: it completes like a words test.
    const run = $customRun.get();
    const mode = run ? (run.timeLimit ? "time" : "words") : config.mode;
    // check for completion for word count mode
    if (mode === "words" || mode === "quotes" || mode === "passages") {
        const targetWords = kbSentence.trim().split(" ");
        const typedWords = kbTypedText.trim().split(" ");
        if (typedWords.length == targetWords.length && typedWords[typedWords.length -1].length === targetWords[targetWords.length -1].length) {
            $kbTypingState.set(KBTYPINGSTATE.COMPLETED);
        }
        else if (kbTypedText.length > 0 && $kbTypingState.get() === KBTYPINGSTATE.IDLE) {
            $kbTypingState.set(KBTYPINGSTATE.TYPING);
        }
    }
    else if (mode === "time") {
        // in time mode, completion is handled by timer
        // check the typing state
        if (kbTypedText.length > 0 && $kbTypingState.get() === KBTYPINGSTATE.IDLE) {
            $kbTypingState.set(KBTYPINGSTATE.TYPING);
        }
    }
})

effect([$kbTypedText, $config], (typedText, config) => {
    if (config.mode === "time" && !$customRun.get()) {
        const words = typedText.trim().split(" ");
        const typedWordsCount = words.filter(Boolean).length;
        const sentenceWords = $kbSentence.get().trim().split(" ");
        const currentSentenceWordsCount = sentenceWords.length;

        // keep a gap of 10 words
        if (currentSentenceWordsCount - typedWordsCount < 30) {
            const wordList = $wordList.get();
            const newWord = wordList ? genOneWord(wordList): "none";
            $kbSentence.set(sentenceWords.join(" ") + " " + newWord.trim());
        }
    }
});

// Long material renders a window of words and grows it as the cursor advances.
effect([$kbTypedText], (typedText) => {
    const run = $customRun.get();
    if (!run) return;
    const current = $kbSentence.get().trim().split(" ").length;
    if (current >= run.words) return;
    const typed = typedText.trim().split(" ").filter(Boolean).length;
    const next = nextWindowCount(run.words, current, typed);
    if (next > current) $kbSentence.set(windowedSentence(run.sentence, next));
});

effect([$wordList, $config], (wordList, config) => {
    if (typeof window === "undefined" || $kbState.get() === KBSTATE.LOADING) return;
    $kbState.set(KBSTATE.LOADING);
    const mode = config.mode;
    const customRun = $customRun.get();
    // The previous source can still be loaded for a moment after a mode switch; only book entries are passages.
    const picked = !customRun && mode === "passages" ? pickQuote(wordList) : null;
    const passage = picked?.book ? picked : null;
    $kbPassage.set(passage);
    const sentence = customRun ? windowedSentence(customRun.sentence, initialWindowCount(customRun.words))
        : mode === "passages" ? passage?.quote ?? ""
        : mode === "quotes" ? (wordList?.type === "quotelist" && wordList.quotes[0]?.book ? "" : createSentenceFromQuotes(wordList))
        : createSentenceFromWords(wordList, mode == "words" ? (challengeForCurrentTest(config).words || parseInt(config.maxWordCount)) : 50);
    $kbSentence.set(sentence);
    $kbState.set(KBSTATE.FOCUSSED);
    $kbTypingState.set(KBTYPINGSTATE.IDLE);
    $kbTypedText.set("");
});

effect([$stopwatch, $kbTypingState], (stopwatch, kbTypingState) => {
    if (!( kbTypingState === KBTYPINGSTATE.TYPING)) {
        return;
    }
    // stop if max time reached, no matter which mode
    const customDuration = $config.get().mode === "time" ? $runChallenge.get().seconds : 0;
    if (stopwatch >= Math.max(MAX_TYPING_TIME_SECONDS, customDuration)) {
        $kbTypingState.set(KBTYPINGSTATE.COMPLETED);
        return;
    }
    const timeoutId = setTimeout(() => {
        // Keep one-decimal precision to avoid float drift (0.2 + 0.2 ...)
        $stopwatch.set(
            Number((stopwatch + ANALYTICS_SAMPLE_INTERVAL_S).toFixed(1)),
        );
    }, ANALYTICS_SAMPLE_INTERVAL_MS);

    return () => clearTimeout(timeoutId);    
});

effect([$countdownTimer, $kbTypingState], (newValue, kbTypingState) => {
    if (!(newValue > 0 && kbTypingState === KBTYPINGSTATE.TYPING)) {
        return;
    }

    const timeoutId = setTimeout(() => {
        const nextValue = newValue - 1;
        $countdownTimer.set(nextValue);
        if (nextValue === 0) {
            // Snap elapsed time to the full configured duration before completing.
            // Otherwise the pending 0.2s stopwatch tick is cancelled and we stop at e.g. 14.8s.
            const durationSec = $customRun.get()?.timeLimit ?? ($runChallenge.get().seconds || Math.round(toMillis($config.get().countdownTime) / 1000));
            if (durationSec > 0) {
                $stopwatch.set(durationSec);
            }
            $kbTypingState.set(KBTYPINGSTATE.COMPLETED);
        }
    }, 1000);

    return () => clearTimeout(timeoutId);
});

effect([$config], (config) => {
    if (typeof window === "undefined") return;
    // reset the dictionary fetch key
    const source = config.mode === "quotes" ? config.quotes : config.mode === "passages" ? passageSourceFor(clientLocale()) : config.dictionary;
    if( source !== $fetchDictionaryKey.get()) {
        $fetchDictionaryKey.set( source );
        $kbState.set(KBSTATE.LOADING);
    }
    const challenge = challengeForCurrentTest(config);
    $runChallenge.set(challenge);
    $strictFailure.set(null);
    // reset the stopwatch
    $stopwatch.set(0);
    // reset the timer based on mode (your own material is never timed)
    const customRun = $customRun.get();
    if (customRun?.timeLimit) {
        // Timed teacher challenge.
        $countdownTimer.set(customRun.timeLimit);
    } else if (config.mode === "time" && !customRun) {
        const timeInMillis = toMillis(config.countdownTime);
        const timeInSeconds = challenge.seconds || Math.round(timeInMillis / 1000);
        $countdownTimer.set(timeInSeconds);
    } else {
        $countdownTimer.set(0);
    }
});
