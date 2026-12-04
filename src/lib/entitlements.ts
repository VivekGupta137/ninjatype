/** One place that says what needs an account (or, later, Pro). `pro-gating` extends this. */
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

export type AccessState = "loading" | "error" | "out" | "unverified" | "ok";

/** Maps the account store state to what a gate should do. `loading` never shows the prompt (no flash, no layout shift). */
export function accessFor(account: { status: string; user?: { emailVerified: boolean } }): AccessState {
    if (account.status === "loading") return "loading";
    if (account.status === "error") return "error";
    if (account.status === "out") return "out";
    return account.user?.emailVerified ? "ok" : "unverified";
}
