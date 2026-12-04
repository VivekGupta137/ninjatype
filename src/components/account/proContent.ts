import { FEATURES } from "@/lib/entitlements";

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
    ...(FEATURES.resultCard.enabled ? ["More result-card layouts, colours and avatars"] : []),
];

export const FREE_FOREVER = [
    "Typing tests, lessons (letters and words) and races",
    "Four weeks of practice history with a free account",
    "Optional sync with a verified email",
    FEATURES.advancedStats.enabled ? "Basic key and rhythm stats" : "Key, finger and rhythm stats",
    "Your own material to practise",
];
