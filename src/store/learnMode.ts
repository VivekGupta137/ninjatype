import { persistentAtom } from "@nanostores/persistent";

export type LearnDrillMode = "letters" | "words";

/** Letters = random key groups (the original drills). Words = real words that use the level's keys. */
export const $learnDrillMode = persistentAtom<LearnDrillMode>("learn-drill-mode", "letters", {
    encode: value => value,
    decode: value => (value === "words" ? "words" : "letters"),
});
