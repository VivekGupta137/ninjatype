import { afterAll, expect, test } from "bun:test";

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }; };
const g = globalThis as Record<string, unknown>;
const saved = { window: g.window, localStorage: g.localStorage, sessionStorage: g.sessionStorage };
afterAll(() => Object.assign(g, saved));

test("a nudge shows at most once per session and a dismissal starts a 7-day cooldown", async () => {
    Object.assign(g, { window: {}, localStorage: memory(), sessionStorage: memory() });
    const { claimProNudge, dismissProNudge } = await import("./proNudge");
    const now = 1_000_000;
    expect(claimProNudge(now)).toBe(true);
    expect(claimProNudge(now)).toBe(false);
    dismissProNudge(now);
    expect(Number((g.localStorage as Storage).getItem("nt-pro-nudge"))).toBe(now + 7 * 86_400_000);
});
