import { persistentAtom } from "@nanostores/persistent";
import { MAX_CUSTOM_LESSONS, sanitizeCustomLessons, type SavedCustomLesson } from "@/lib/learn/customLesson";

/** Pro custom lessons saved on this device only. */
export const $customLessons = persistentAtom<SavedCustomLesson[]>("learn-custom-lessons", [], {
    encode: JSON.stringify,
    decode: value => { try { return sanitizeCustomLessons(JSON.parse(value)); } catch { return []; } },
});

export function saveCustomLesson(lesson: Omit<SavedCustomLesson, "id">): "saved" | "full" {
    const list = $customLessons.get();
    if (list.length >= MAX_CUSTOM_LESSONS) return "full";
    $customLessons.set([{ ...lesson, id: `cl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` }, ...list]);
    return "saved";
}
export const deleteCustomLesson = (id: string) => $customLessons.set($customLessons.get().filter(lesson => lesson.id !== id));
