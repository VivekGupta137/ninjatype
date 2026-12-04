/**
 * Dev-only account switch for checking Free/Pro gates without a working `/api/me`.
 * Under `astro dev`, open any page with `?tier=guest|free|pro` (kept for the tab in sessionStorage);
 * `?tier=off` clears it. While a tier is set, every Pro feature flag is switched on in the browser.
 * Production builds compile this to `null`.
 */
export type DevTier = "guest" | "free" | "pro";

const KEY = "dev:tier";
const isTier = (value: string | null): value is DevTier => value === "guest" || value === "free" || value === "pro";

export function devTier(): DevTier | null {
    if (!import.meta.env?.DEV || typeof window === "undefined") return null;
    try {
        const param = new URLSearchParams(window.location.search).get("tier");
        if (param === "off") sessionStorage.removeItem(KEY);
        else if (isTier(param)) sessionStorage.setItem(KEY, param);
        const stored = sessionStorage.getItem(KEY);
        return isTier(stored) ? stored : null;
    } catch {
        return null;
    }
}

/** Stores the tier for this tab (`null` = real account) and reloads without the `?tier` param so gates re-evaluate. */
export function setDevTier(tier: DevTier | null): void {
    if (!import.meta.env?.DEV || typeof window === "undefined") return;
    try {
        if (tier) sessionStorage.setItem(KEY, tier);
        else sessionStorage.removeItem(KEY);
    } catch { /* storage blocked: the URL param below still applies */ }
    const url = new URL(window.location.href);
    url.searchParams.delete("tier");
    if (!tier) url.searchParams.set("tier", "off");
    window.location.assign(url.toString());
}
