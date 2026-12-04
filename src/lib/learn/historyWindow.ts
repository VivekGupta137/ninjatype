/**
 * Who sees how much saved history:
 * guest (not signed in) = none, free account = the last 2 weeks, Pro = everything.
 * Hidden entries are never deleted; bests and streaks still count them.
 */
export const FREE_HISTORY_DAYS = 14;
const DAY_MS = 86_400_000;

export type HistoryTier = "guest" | "free" | "pro";
export interface Windowed<T> { visible: T[]; lockedCount: number }

/** `at` returns an entry's timestamp in ms. `visible` is newest first for guest/free; Pro gets the list unchanged. */
export function visibleWindow<T>(items: readonly T[], opts: { tier: HistoryTier; now?: number; at: (item: T) => number }): Windowed<T> {
    if (opts.tier === "pro") return { visible: [...items], lockedCount: 0 };
    if (opts.tier === "guest") return { visible: [], lockedCount: items.length };
    const cutoff = (opts.now ?? Date.now()) - FREE_HISTORY_DAYS * DAY_MS;
    const visible = items.filter(item => opts.at(item) >= cutoff).sort((a, b) => opts.at(b) - opts.at(a));
    return { visible, lockedCount: items.length - visible.length };
}

/** The parts of the account state that decide the tier (structural, so this file needs no store import). */
export type TierAccount = { status: "loading" } | { status: "out" } | { status: "error" } | { status: "in"; pro: boolean };

/**
 * Tier for the current account. While the account loads or fails nothing is hidden (`pro`);
 * `unlimited` is for teacher-shared data, which is never limited.
 */
export function historyTierFor(account: TierAccount, unlimited = false): HistoryTier {
    if (unlimited || account.status === "loading" || account.status === "error") return "pro";
    if (account.status === "out") return "guest";
    return account.pro ? "pro" : "free";
}
