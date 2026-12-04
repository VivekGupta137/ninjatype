/**
 * How often the "check your inbox" screen asks whether the address was confirmed (e.g. on a phone).
 * Fast at first, when the user is most likely opening the email, then slower; gives up after 30 minutes
 * (returning to the tab still triggers a check). Each check is a password sign-in, so keep this modest.
 */
export const POLL_FAST_MS = 7_000; // Better Auth allows 3 sign-ins per 10s per IP; stay well under it
export const POLL_SLOW_MS = 15_000;
export const POLL_FAST_FOR_MS = 3 * 60_000;
export const POLL_GIVE_UP_MS = 30 * 60_000;
/** Minimum gap between checks, so focus + visibilitychange (and quick tab switching) don't stack requests. */
export const POLL_MIN_GAP_MS = 4_000;

export function nextPollDelay(elapsedMs: number): number | null {
    if (elapsedMs >= POLL_GIVE_UP_MS) return null;
    return elapsedMs < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS;
}
