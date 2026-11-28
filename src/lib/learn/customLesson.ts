import { cleanMaterialText } from "../customMaterial";

export const CUSTOM_KEY_ROWS = ["qwertyuiop", "asdfghjkl;", "zxcvbnm,./"] as const;
export const CUSTOM_KEYS: readonly string[] = CUSTOM_KEY_ROWS.join("").split("");
export const CUSTOM_LENGTHS = [10, 20, 40] as const;
export const MAX_CUSTOM_LESSONS = 20;
export const MAX_CUSTOM_WORDS = 300;
export const MIN_CUSTOM_WORDS = 3;
const MAX_WORD_CHARS = 24;
const MIN_KEYS = 2;

export interface SavedCustomLesson { id: string; title: string; keys: string[]; words: string[] | null; mode: "letters" | "words"; length: number }

/** Pasted words become unique, typeable tokens. Returns the cleaned words and how many were dropped. */
export function parseCustomWords(raw: string): { words: string[]; dropped: number } {
    const tokens = cleanMaterialText(raw).text.split(" ").filter(Boolean);
    const seen = new Set<string>();
    const words: string[] = [];
    let dropped = 0;
    for (const token of tokens) {
        if (token.length > MAX_WORD_CHARS || seen.has(token)) { dropped++; continue; }
        seen.add(token);
        if (words.length < MAX_CUSTOM_WORDS) words.push(token); else dropped++;
    }
    return { words, dropped };
}

export const canStartKeys = (keys: string[]) => new Set(keys.filter(key => CUSTOM_KEYS.includes(key))).size >= MIN_KEYS;
export const canStartWords = (words: string[]) => words.length >= MIN_CUSTOM_WORDS;

export function sanitizeCustomLessons(value: unknown): SavedCustomLesson[] {
    if (!Array.isArray(value)) return [];
    const out: SavedCustomLesson[] = [];
    for (const raw of value) {
        if (!raw || typeof raw !== "object") continue;
        const v = raw as Record<string, unknown>;
        if (typeof v.id !== "string" || typeof v.title !== "string") continue;
        const keys = Array.isArray(v.keys) ? [...new Set((v.keys as unknown[]).filter((k): k is string => typeof k === "string" && CUSTOM_KEYS.includes(k)))] : [];
        const words = Array.isArray(v.words) ? (v.words as unknown[]).filter((w): w is string => typeof w === "string" && !!w && w.length <= MAX_WORD_CHARS && !/\s/.test(w)).slice(0, MAX_CUSTOM_WORDS) : null;
        if (words ? !canStartWords(words) : !canStartKeys(keys)) continue;
        const length = (CUSTOM_LENGTHS as readonly number[]).includes(v.length as number) ? (v.length as number) : 20;
        out.push({ id: v.id.slice(0, 40), title: v.title.slice(0, 60) || "Custom lesson", keys: words ? [] : keys, words, mode: v.mode === "words" ? "words" : "letters", length });
    }
    return out.slice(0, MAX_CUSTOM_LESSONS);
}
