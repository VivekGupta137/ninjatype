import type { LearnLocale } from "@/lib/learnLocale";

/** Word lists for Words mode, loaded on demand so the lesson page does not ship them by default. */
const LOADERS: Partial<Record<LearnLocale, () => Promise<{ default: { words: string[] } }>>> = {
    en: () => import("@/data/words-5k.json"),
    de: () => import("@/data/words-de-1k.json"),
    fr: () => import("@/data/words-fr-1k.json"),
    it: () => import("@/data/words-it-1k.json"),
    nl: () => import("@/data/words-nl-1k.json"),
    no: () => import("@/data/words-no-1k.json"),
    da: () => import("@/data/words-da-1k.json"),
    sv: () => import("@/data/words-sv-1k.json"),
};
const cache = new Map<LearnLocale, string[]>();

/** Japanese lessons use romaji keys, so there is no matching word list. */
export const hasWordPool = (locale: LearnLocale): boolean => locale in LOADERS;
export const getCachedWordPool = (locale: LearnLocale): string[] | null => cache.get(locale) ?? null;

export async function loadWordPool(locale: LearnLocale): Promise<string[] | null> {
    const load = LOADERS[locale];
    if (!load) return null;
    const cached = cache.get(locale);
    if (cached) return cached;
    try {
        const words = (await load()).default.words;
        cache.set(locale, words);
        return words;
    } catch {
        return null;
    }
}
