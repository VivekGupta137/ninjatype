/** Shared account gates and rollout policy for Pro features. */
import { devTier } from "./devTier";

export type GateSurface = "multiplayer" | "material" | "learn" | "history";
export type Need = "open" | "account" | "pro";

export const ENTITLEMENTS: Record<string, { surface: GateSurface; needs: Need }> = {
    quickRace: { surface: "multiplayer", needs: "open" },
    racingRooms: { surface: "multiplayer", needs: "account" },
    myMaterial: { surface: "material", needs: "account" },
    lessonLevel1: { surface: "learn", needs: "open" },
    lessonLevel2Plus: { surface: "learn", needs: "account" },
    history: { surface: "history", needs: "account" },
    historyBeyond4Weeks: { surface: "history", needs: "pro" },
};

export const FEATURES = {
    advancedStats: { enabled: false, free: false, pro: true },
    historyDepth: { enabled: false, free: 28, pro: null },
    historyExport: { enabled: false, free: false, pro: true },
    materialCapacity: { enabled: false, free: 3, pro: 500, legacy: 20 },
    materialLibrary: { enabled: false, free: false, pro: true },
    strictModes: { enabled: false, free: false, pro: true },
    themes: { enabled: false, free: 3, pro: null },
    resultCard: { enabled: false, free: false, pro: true },
} as const satisfies Record<string, { enabled: boolean; free: boolean | number | null; pro: boolean | number | null; legacy?: number }>;

export type ProFeature = keyof typeof FEATURES;

// Dev only: `?tier=guest|free|pro` switches every gate on in the browser (see `lib/devTier.ts`).
if (import.meta.env?.DEV && devTier()) for (const flag of Object.values(FEATURES)) (flag as { enabled: boolean }).enabled = true;
type ProAccount = { status: "loading" | "error" | "out" } | { status: "in"; pro: boolean };

export function entitlement<K extends ProFeature>(feature: K, pro: boolean): (typeof FEATURES)[K]["free" | "pro"];
export function entitlement(feature: ProFeature, pro: boolean) {
    return FEATURES[feature][pro ? "pro" : "free"];
}

/** Pending accounts never see upgrade prompts. Caps still use the last known tier. */
export function entitlementFor(feature: ProFeature, account: ProAccount, cached = false, enabled: boolean = FEATURES[feature].enabled) {
    const pending = account.status === "loading" || account.status === "error";
    const pro = account.status === "in" ? account.pro : pending && cached;
    return { enabled, pending, pro, locked: enabled && !pending && !pro, value: entitlement(feature, pro) };
}

export function materialLimit(pro: boolean, enabled: boolean = FEATURES.materialCapacity.enabled) {
    return enabled ? entitlement("materialCapacity", pro) : FEATURES.materialCapacity.legacy;
}

export type AccessState = "loading" | "error" | "out" | "unverified" | "ok";

/** Maps the account store state to what a gate should do. `loading` never shows the prompt (no flash, no layout shift). */
export function accessFor(account: { status: string; user?: { emailVerified: boolean } }): AccessState {
    if (account.status === "loading") return "loading";
    if (account.status === "error") return "error";
    if (account.status === "out") return "out";
    return account.user?.emailVerified ? "ok" : "unverified";
}
