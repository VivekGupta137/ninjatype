/** Guests can practise level 1 of every finger; later levels need a free account. */
export const FREE_LESSON_LEVELS = 1;
export const lessonRequiresAccount = (level: number) => level > FREE_LESSON_LEVELS;
