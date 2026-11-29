/**
 * Touch-typing finger key mappings for the Arabic 101 layout.
 *
 * Fingering follows the physical QWERTY positions (the Arabic letters sit on
 * the same keys), left hand first within each finger pair:
 * - Index fingers: ب (F) ل (G) ر (V) ف (T) ق (R) | ا (H) ت (J) ى (N) ة (M) غ (Y) ع (U)
 * - Middle fingers: ي (D) ث (E) ؤ (C) | ن (K) ه (I) و (,)
 * - Ring fingers: س (S) ص (W) ء (X) | م (L) خ (O) ز (.)
 * - Little fingers: ش (A) ض (Q) ئ (Z) | ك (;) ح (P) ط (') ج ([) د (]) ظ (/)
 * The lam-alef key "لا" (B) types two characters, so it is not a lesson key.
 *
 * @module fingerKeysAr
 */

import type { FingerType } from "./fingerKeys";

export const FINGER_KEYS_AR: Record<FingerType, string[]> = {
    pointer: ["ب", "ل", "ر", "ف", "ق", "ا", "ت", "ى", "ة", "غ", "ع"],
    middle: ["ي", "ث", "ؤ", "ن", "ه", "و"],
    ring: ["س", "ص", "ء", "م", "خ", "ز"],
    pinky: ["ش", "ض", "ئ", "ك", "ح", "ط", "ج", "د", "ظ"],
};

export const FINGER_NAMES_AR: Record<FingerType, string> = {
    pointer: "السبابة",
    middle: "الوسطى",
    ring: "البنصر",
    pinky: "الخنصر",
};

export const FINGER_HEADINGS_AR: Record<FingerType, string> = {
    pointer: "السبابة",
    middle: "الوسطى",
    ring: "البنصر",
    pinky: "الخنصر",
};
