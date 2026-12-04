/**
 * Book passages (the "Passages" test mode): public-domain excerpts per locale, served from `/api/words/<source>/`.
 * Locales without their own set fall back to English; the mode key is only shown where a set exists.
 */
export const PASSAGE_SOURCES = {
    en: "passages-en",
} as const satisfies Partial<Record<string, string>>;

export type PassageSource = (typeof PASSAGE_SOURCES)[keyof typeof PASSAGE_SOURCES];

export const hasPassages = (locale: string): boolean => Object.hasOwn(PASSAGE_SOURCES, locale);

export const passageSourceFor = (locale: string): PassageSource =>
    (PASSAGE_SOURCES as Record<string, PassageSource>)[locale] ?? PASSAGE_SOURCES.en;
