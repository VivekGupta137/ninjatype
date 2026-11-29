/**
 * Arabic 101 (Windows "Arabic (101)") letter rows for the lesson keyboards.
 *
 * Rows follow the physical QWERTY positions, so they are listed left to right
 * exactly as the keys sit on the hardware: the top row starts with ض (Q) and
 * the home row with ش (A). The bottom-row key "لا" (B) types two characters
 * (lam + alef) with one keypress, so it is shown on the keyboard but is never
 * part of a lesson's key set. Harakat, ،/؟ and the other shift-layer keys are
 * not drilled.
 *
 * @module arabic101Layout
 */

/** Physical Arabic 101 letter rows (no number row) used by the Arabic lessons. */
export const ARABIC_101_LETTER_ROWS: string[][] = [
    ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
    ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط"],
    ["ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز", "ظ"],
];

export const ARABIC_101_HOME_KEYS: Record<string, string[]> = {
    left: ["ش", "س", "ي", "ب"],
    right: ["ت", "ن", "م", "ك"],
};
