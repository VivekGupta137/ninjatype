/**
 * Arabic lesson details (home keys, descriptions, cues) for the Arabic 101 layout.
 * Mirrors components/learn/lessonDetails.ts for the English lessons.
 */

import type { FingerType } from "@/constants/fingerKeys";

export const LESSON_DETAILS_AR: Record<FingerType, { homeKeys: string[]; description: string; cue: string }> = {
    pointer: { homeKeys: ["ب", "ت"], description: "ابدأ بالسبابتين، فهما تغطيان أكبر عدد من الأزرار.", cue: "اشعر بالنتوءين الصغيرين على زرّي ب وت. هذا هو وضع البداية لديك." },
    middle: { homeKeys: ["ي", "ن"], description: "ابنِ إيقاعًا ثابتًا بضغطات قصيرة ومستقيمة.", cue: "ضع إصبعيك على ي و-ن. مدّهما إلى الأعلى أو الأسفل ثم عُد دائمًا." },
    ring: { homeKeys: ["س", "م"], description: "امنح البنصر استقلالًا أكبر دون أن تُرهق الأصابع الأخرى.", cue: "ضع إصبعيك على س وم، وأبقِ بقية الأصابع مسترخية أثناء الوصول." },
    pinky: { homeKeys: ["ش", "ك"], description: "اكتسب تحكّمًا في الأزرار الخارجية من لوحة المفاتيح العربية.", cue: "ضع إصبعيك على ش وك. اضغط بخفّة ودون أن تلوي معصمك." },
};
