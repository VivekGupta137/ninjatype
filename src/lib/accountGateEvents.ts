import type { GateSurface } from "./entitlements";

export type GateEvent = "account_gate_shown" | "account_gate_signup" | "account_gate_verified" | "account_gate_return";
const KEY = "nt-gate-surface";

/** Pushes to the GTM dataLayer (consent is handled in GTM). */
export function trackGate(event: GateEvent, surface: GateSurface) {
    if (typeof window === "undefined") return;
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer ??= []).push({ event, surface });
}
/** Remembers which gate sent the visitor away, so the return can be attributed. */
export const rememberGate = (surface: GateSurface) => { try { sessionStorage.setItem(KEY, surface); } catch { /* private mode */ } };
export function takeGate(): GateSurface | null {
    try { const v = sessionStorage.getItem(KEY) as GateSurface | null; sessionStorage.removeItem(KEY); return v; } catch { return null; }
}
export function peekGate(): GateSurface | null { try { return sessionStorage.getItem(KEY) as GateSurface | null; } catch { return null; } }
