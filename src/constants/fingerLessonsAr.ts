/**
 * Arabic 101 finger lessons — mirrors constants/fingerLessons.ts.
 *
 * Level structure matches the English lessons (home anchors → upper reaches →
 * all keys). Drills are built from real Arabic words that use the level's keys,
 * not random letter strings: random letters render as meaningless joined
 * shapes in Arabic and teach the wrong visual patterns.
 *
 * @module fingerLessonsAr
 */

import { FINGER_KEYS_AR } from "./fingerKeysAr";
import type { FingerType } from "./fingerKeys";
import { generateSentenceFromKeys, getLevelFrom, type FingerLevel } from "./fingerLessons";

export const FINGER_LEVELS_AR: Record<FingerType, FingerLevel[]> = {
    pointer: [
        { name: "وضع البداية", keys: ["ب", "ت"], cue: "ابحث عن النتوءين على ب وت دون أن تنظر إلى لوحة المفاتيح." },
        { name: "البداية والصف العلوي", keys: ["ب", "ل", "ا", "ت", "ق", "ف", "غ", "ع"], cue: "أضف أزرار الصف العلوي. بعد كل ضغطة عُد إلى وضع البداية." },
        { name: "كل الأزرار", keys: [...FINGER_KEYS_AR.pointer], cue: "أضف الصف السفلي (ر، ى، ة). حرّك الإصبع لا المعصم." },
    ],
    middle: [
        { name: "وضع البداية", keys: ["ي", "ن"], cue: "ضع إصبعيك على ي ون واسترخِ، ثم اضغط بالتناوب بين اليدين." },
        { name: "الصف العلوي", keys: ["ي", "ن", "ث", "ه"], cue: "من ي إلى ث ومن ن إلى ه، ثم عُد إلى وضع البداية." },
        { name: "كل الأزرار", keys: [...FINGER_KEYS_AR.middle], cue: "أضف ؤ وو. الدقة أهم من السرعة، فلا تنسَ وضع البداية." },
    ],
    ring: [
        { name: "وضع البداية", keys: ["س", "م"], cue: "ضع البنصرين على س وم، وأرخِ بقية أصابعك." },
        { name: "الصف العلوي", keys: ["س", "م", "ص", "خ"], cue: "من س إلى ص ومن م إلى خ. حرّك الإصبع وحده، لا اليد كلها." },
        { name: "كل الأزرار", keys: [...FINGER_KEYS_AR.ring], cue: "أضف ء وز. حافظ على إيقاع ثابت." },
    ],
    pinky: [
        { name: "وضع البداية", keys: ["ش", "ك"], cue: "ضع الخنصرين على ش وك برفق، وابدأ ببطء." },
        { name: "الصف العلوي", keys: ["ش", "ك", "ض", "ح", "ط"], cue: "من ش إلى ض ومن ك إلى ح وط. لا تلوِ يدك." },
        { name: "كل الأزرار", keys: [...FINGER_KEYS_AR.pinky], cue: "أضف ئ وج ود وظ. الخنصر يحتاج تحكمًا لا قوة." },
    ],
};

export const getFingerLevelAr = (finger: FingerType, level: number): FingerLevel =>
    getLevelFrom(FINGER_LEVELS_AR, finger, level);

/** Common short MSA words (no harakat) used to build drills; kept small because learnLocale is bundled everywhere. */
const DRILL_WORDS = (
    "في من على إلى عن مع هذا هذه ذلك التي الذي كان كانت هو هي نحن أنا أنت هم كل بعد قبل بين حتى لكن أو ثم إذا لا نعم ما كيف أين متى هنا هناك الآن اليوم غدا أمس دائما أبدا جدا كثير قليل كبير صغير جديد قديم جميل سريع بطيء طويل قصير " +
    "بيت باب كتاب قلم ورقة مدرسة طالب معلم درس صف يوم ليل شمس قمر نجم سماء أرض بحر نهر جبل شجرة زهرة ماء نار هواء طعام خبز لبن لحم فاكهة تفاح عنب تمر شاي قهوة سيارة طريق مدينة قرية بلد وطن عمل مال سوق تاجر طبيب مهندس رجل امرأة طفل بنت ولد أب أم أخ أخت صديق عائلة حياة وقت ساعة دقيقة أسبوع شهر سنة عام صباح مساء " +
    "كتب قرأ لعب ذهب جاء أكل شرب نام فهم علم عرف سمع نظر قال سأل أجاب فتح أغلق بدأ انتهى حمل وضع أخذ أعطى يكتب يقرأ يلعب يذهب يأكل يشرب يعمل يعلم يفهم يسمع ينظر يقول يبدأ يحب يريد يستطيع " +
    "حب سلام شكرا أهلا مرحبا نجاح سعادة صحة قوة فكرة سؤال جواب حل لغة كلمة حرف جملة صفحة رسالة هاتف حاسوب لوحة مفاتيح شاشة فأرة برنامج موقع شبكة سرعة دقة تدريب اختبار تمرين مهارة"
).split(" ");

const shuffled = <T,>(items: T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};

const MIN_SCORE = 0.5;
const DRILL_LENGTH = 10;

/** Share of a word's letters that are level keys. */
const keyShare = (word: string, keys: Set<string>) => [...word].filter(letter => keys.has(letter)).length / word.length;

/**
 * Arabic lessons: a drill sentence for a finger level. Real words made mostly
 * of the level's keys come first; letter groups pad the drill when the level
 * has too few matching words (the two-key home levels).
 */
export const generateLevelSentenceAr = (finger: FingerType, level: number): string => {
    const levelKeys = getFingerLevelAr(finger, level).keys;
    const keys = new Set(levelKeys);
    const words = shuffled(DRILL_WORDS.filter(word => keyShare(word, keys) >= MIN_SCORE))
        .sort((a, b) => keyShare(b, keys) - keyShare(a, keys))
        .slice(0, DRILL_LENGTH);
    if (words.length >= DRILL_LENGTH) return shuffled(words).join(" ");
    const filler = generateSentenceFromKeys(levelKeys).split(" ").slice(0, DRILL_LENGTH - words.length);
    return shuffled([...words, ...filler]).join(" ");
};
