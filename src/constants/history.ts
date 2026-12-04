/**
 * Constants for typing history feature
 */

/**
 * Maximum number of sessions to store before auto-trimming
 * Prevents localStorage from filling up
 */
export const MAX_HISTORY_SESSIONS = 1000;

/**
 * localStorage key for storing typing session history
 */
export const HISTORY_STORAGE_KEY = "history:sessions";

/**
 * Time range options with their corresponding day values
 */
/** Period /history/ opens with: recent practice first; widen it from the period dropdown. */
export const DEFAULT_TIME_RANGE = "2weeks";

/** Widest period a free account can view (matches `FREE_HISTORY_DAYS`). */
export const FREE_WIDEST_RANGE = "2weeks";

export const TIME_RANGES = {
    "1day": { days: 1, pro: false, label: "24h" },
    "7days": { days: 7, pro: false, label: "7 days" },
    "2weeks": { days: 14, pro: false, label: "14 days" },
    "1month": { days: 30, pro: true, label: "30 days" },
    "2months": { days: 60, pro: true, label: "2 months" },
    "6months": { days: 182, pro: true, label: "6 months" },
    "1year": { days: 365, pro: true, label: "1 year" },
    all: { days: null, pro: false, label: "All time" },
} as const;

/**
 * Minimum valid values for session data
 */
export const SESSION_VALIDATION = {
    MIN_WPM: 0,
    MIN_DURATION: 0,
    MIN_ACCURACY: 0,
    MAX_ACCURACY: 100,
} as const;
