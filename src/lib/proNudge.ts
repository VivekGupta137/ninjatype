const KEY = "nt-pro-nudge";
const COOLDOWN_MS = 7 * 86_400_000;
let shown = false;

/** Call after mount, when a nudge is actually eligible to be displayed. */
export function claimProNudge(now = Date.now()): boolean {
    if (shown || typeof window === "undefined") return false;
    try {
        if (sessionStorage.getItem(KEY) || now < Number(localStorage.getItem(KEY) ?? 0)) return false;
        sessionStorage.setItem(KEY, "1");
    } catch { /* storage unavailable; still deduplicate on the current page */ }
    shown = true;
    return true;
}

export function dismissProNudge(now = Date.now()) {
    try { localStorage.setItem(KEY, String(now + COOLDOWN_MS)); } catch { /* private mode */ }
}
