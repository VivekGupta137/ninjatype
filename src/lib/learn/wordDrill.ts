import { hashSeed, mulberry32 } from "@/lib/training/drills";

/**
 * Words mode for the finger lessons: real words that use the level's keys instead of random key strings.
 * Pure and seeded. Every level key still appears in the drill, so the mastery gate is unchanged.
 */
export const DRILL_WORDS = 10;
const MAX_EXTRA_WORDS = 4;
const MIN_CANDIDATES = 8;
const MIN_LENGTH = 2;
const MAX_LENGTH = 7;
const PREFERRED_SCORE = 0.6;
const isLetter = (key: string) => /^\p{L}$/u.test(key);

/** Share of a word's letters that are level keys: 1 means the word uses only practised keys. */
export const wordScore = (word: string, keys: ReadonlySet<string>): number => {
    const letters = [...word];
    return letters.filter(letter => keys.has(letter)).length / letters.length;
};

/**
 * Builds a drill of real words containing the level keys, or null when the word list has too few matches
 * (callers then fall back to letter groups). Words made mostly of level keys are preferred.
 */
export function buildLevelWordDrill(levelKeys: string[], pool: string[], seed: string, count = DRILL_WORDS): string | null {
    const letterKeys = [...new Set(levelKeys.filter(isLetter))];
    const otherKeys = [...new Set(levelKeys.filter(key => !isLetter(key)))];
    if (!letterKeys.length) return null;
    const keySet = new Set(letterKeys);
    // Skip abbreviations and proper nouns (only already-lowercase entries).
    const candidates = [...new Set(pool.filter(word => word === word.toLowerCase()))]
        .filter(word => /^\p{L}+$/u.test(word) && [...word].length >= MIN_LENGTH && [...word].length <= MAX_LENGTH && [...word].some(letter => keySet.has(letter)))
        .sort();
    if (candidates.length < MIN_CANDIDATES) return null;

    const scored = candidates.map(word => ({ word, score: wordScore(word, keySet) })).sort((a, b) => b.score - a.score || (a.word < b.word ? -1 : 1));
    const strong = scored.filter(item => item.score >= PREFERRED_SCORE);
    const preferred = (strong.length >= 20 ? strong : scored.slice(0, 60)).map(item => item.word);
    const rand = mulberry32(hashSeed(seed));
    const randomFrom = <T,>(items: T[]): T => items[Math.floor(rand() * items.length)];

    // Greedy cover: take words that add the most uncovered level keys, preferring words made of practised keys.
    const slashes = otherKeys.filter(key => key === "/").length;
    const target = count + slashes;
    const picked: string[] = [];
    const uncovered = new Set(letterKeys);
    const maxWords = target + MAX_EXTRA_WORDS;
    while (uncovered.size && picked.length < maxWords) {
        const options = candidates.filter(word => !picked.includes(word));
        let best = 0;
        for (const word of options) best = Math.max(best, [...uncovered].filter(key => word.includes(key)).length);
        if (!best) return null; // some key has no word at all
        const top = options.filter(word => [...uncovered].filter(key => word.includes(key)).length === best);
        const bestScore = Math.max(...top.map(word => wordScore(word, keySet)));
        const word = randomFrom(top.filter(item => wordScore(item, keySet) === bestScore));
        picked.push(word);
        for (const key of [...uncovered]) if (word.includes(key)) uncovered.delete(key);
    }
    if (uncovered.size) return null;
    while (picked.length < target) {
        const fresh = preferred.filter(word => !picked.includes(word));
        const options = fresh.length ? fresh : preferred.filter(word => word !== picked[picked.length - 1]);
        picked.push(randomFrom(options.length ? options : preferred));
    }
    // Shuffle without leaving the same word next to itself.
    for (let i = picked.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    const items = [...picked];
    // Punctuation keys ride on words so the drill still practises them.
    let slot = 0;
    const nextSlot = () => { const index = (slot * 2 + 1) % items.length; slot++; return index; };
    for (const key of otherKeys) {
        if (key === "/") {
            const index = Math.min(nextSlot(), items.length - 2);
            items.splice(index, 2, `${items[index]}/${items[index + 1]}`);
        } else {
            const index = nextSlot();
            items[index] = `${items[index]}${key}`;
        }
    }
    return items.join(" ");
}
