/**
 * Arabic-script helpers for the typing engine.
 *
 * Arabic letters join to their neighbours, and the browser only joins letters
 * that sit in the same text run. The per-letter `inline-block` boxes used for
 * Latin text split every word into isolated letters, so Arabic words are
 * rendered with plain inline letter elements instead (see Letter.tsx).
 *
 * @module arabicScript
 */

const ARABIC_SCRIPT = /\p{Script=Arabic}/u;

/** True when the text contains at least one Arabic-script character. */
export const hasArabicScript = (text: string): boolean => ARABIC_SCRIPT.test(text);
