import { expect, test } from "bun:test";
import { nextPollDelay, POLL_FAST_FOR_MS, POLL_FAST_MS, POLL_GIVE_UP_MS, POLL_SLOW_MS } from "./verificationPoll";

test("polls fast first, then slower, then stops", () => {
    expect(nextPollDelay(0)).toBe(POLL_FAST_MS);
    expect(nextPollDelay(POLL_FAST_FOR_MS - 1)).toBe(POLL_FAST_MS);
    expect(nextPollDelay(POLL_FAST_FOR_MS)).toBe(POLL_SLOW_MS);
    expect(nextPollDelay(POLL_GIVE_UP_MS - 1)).toBe(POLL_SLOW_MS);
    expect(nextPollDelay(POLL_GIVE_UP_MS)).toBeNull();
});
