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
export const TIME_RANGES = {
    "1day": { days: 1, pro: false, label: "24h" },
    "7days": { days: 7, pro: false, label: "7 days" },
    "2weeks": { days: 14, pro: false, label: "14 days" },
    "1month": { days: 30, pro: true, label: "30 days" },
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
