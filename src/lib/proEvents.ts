import { FEATURES, type ProFeature } from "./entitlements";

const KEY = "nt-pro-feature";
const views = new WeakMap<Element, true>();
type Event = "pro_lock_view" | "pro_lock_click" | "pro_signup_click" | "pro_checkout_start";

export function trackPro(event: Event, feature: ProFeature | "direct") {
    if (typeof window === "undefined") return;
    const w = window as Window & { dataLayer?: unknown[] };
    (w.dataLayer ??= []).push({ event, feature });
}

export function trackProView(element: Element, feature: ProFeature) {
    if (views.has(element)) return;
    views.set(element, true);
    trackPro("pro_lock_view", feature);
}

export function rememberProClick(feature: ProFeature) {
    try { sessionStorage.setItem(KEY, feature); } catch { /* private mode */ }
    trackPro("pro_lock_click", feature);
}

export function checkoutFeature(): ProFeature | "direct" {
    try {
        const value = sessionStorage.getItem(KEY);
        return value && Object.hasOwn(FEATURES, value) ? value as ProFeature : "direct";
    } catch { return "direct"; }
}
