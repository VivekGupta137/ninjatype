import { FEATURES } from "@/lib/entitlements";

/** Plan prices in USD; shared by the plan cards and the /pro/ page copy. */
export const PRO_PRICE = { monthly: 3, yearly: 18 } as const;
/** Free trial on a first Pro subscription, both plans. Set on the products in the Dodo dashboard; keep this in step with it. */
export const PRO_TRIAL_DAYS = 7;
export const PRO_YEARLY_SAVING = Math.round((1 - PRO_PRICE.yearly / (PRO_PRICE.monthly * 12)) * 100);

/** What Pro includes and what stays free; shared by the plan cards and the /pro/ page. */
export const PRO_INCLUDES = [
    "Full retained practice history across devices",
    "Adaptive daily training",
    "Weekly review of like-for-like tests",
    "Lesson coaching: progress, review schedule, custom lessons",
    "Custom colour themes",
    ...(FEATURES.advancedStats.enabled ? ["Heatmap, finger and hand stats, and key-pair timings"] : []),
    ...(FEATURES.historyExport.enabled ? ["History and key stats export in CSV or JSON"] : []),
    ...(FEATURES.materialCapacity.enabled ? [`Up to ${FEATURES.materialCapacity.pro} saved practice texts (stored in your browser, as space allows)`] : []),
    ...(FEATURES.materialLibrary.enabled ? ["Search, tag, favourite and sort saved practice texts"] : []),
    ...(FEATURES.strictModes.enabled ? ["Strict typing rules and custom test lengths"] : []),
];

export const FREE_FOREVER = [
    "Typing tests, lessons (letters and words) and races",
    "Four weeks of practice history with a free account",
    "Optional sync with a verified email",
    FEATURES.advancedStats.enabled ? "Basic key and rhythm stats" : "Key, finger and rhythm stats",
    "Your own material to practise",
];
