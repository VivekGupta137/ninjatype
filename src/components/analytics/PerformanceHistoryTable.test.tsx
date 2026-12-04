import { afterEach, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import PerformanceHistoryTable from "./PerformanceHistoryTable";
import { $account, type AccountState } from "@/store/account";
import { $history } from "@/store/history";
import type { TypingSession } from "@/store/history";

const DAY = 86_400_000;
const session = (id: string, daysAgo: number): TypingSession => ({ id, timestamp: Date.now() - daysAgo * DAY, wpm: 60, cpm: 300, accuracy: 95, errors: 1, duration: 30, mode: "time" });
const mixed = [session("a", 1), session("b", 2), session("c", 60), session("d", 90)];

const render = (account: AccountState, sessions: TypingSession[]) => {
    $account.set(account);
    $history.set({ ...$history.get(), sessions });
    return renderToStaticMarkup(<PerformanceHistoryTable />);
};
const signedIn = (pro: boolean): AccountState => ({ status: "in", user: { id: "u", email: "a@b.c" } as never, pro, proUntil: null, source: null, advertiser: null });

const initial = { account: $account.get(), history: $history.get() };
afterEach(() => { $account.set(initial.account); $history.set(initial.history); });

test("guest with sessions sees the sign-up prompt, not the attempts", () => {
    const html = render({ status: "out" }, mixed);
    expect(html).toContain("View your typing history");
    expect(html).toContain("Create a free account");
    expect(html).not.toContain("history-sessions-panel");
});

test("free account sees a locked row for attempts older than 2 weeks", () => {
    const html = render(signedIn(false), mixed);
    expect(html).toContain("2 earlier attempts (older than 2 weeks)");
    expect(html).toContain("Unlock with Pro");
    expect(html).toContain('href="/pro/"');
});

test("pro sees no locked row", () => {
    const html = render(signedIn(true), mixed);
    expect(html).not.toContain("older than 2 weeks");
    expect(html).not.toContain("Unlock with Pro");
});

test("free account hides pagination and only shows the 10 most recent attempts", () => {
    const recent15 = Array.from({ length: 15 }, (_, i) => ({
        ...session(`r-${i}`, i * 0.1),
        wpm: 50 + i,
    }));
    const html = render(signedIn(false), recent15);
    const rows = html.match(/class="history-row/g) ?? [];
    expect(rows.length).toBe(10);
    expect(html).not.toContain("history-pagination");
    expect(html).not.toContain("history-page-size");
    expect(html).toContain("Recent 10 of 15");
    expect(html).toContain("5 older attempts are safely saved");
});

test("pro account keeps pagination and page-size controls", () => {
    const recent15 = Array.from({ length: 15 }, (_, i) => session(`p-${i}`, i * 0.1));
    const html = render(signedIn(true), recent15);
    expect(html).toContain("history-pagination");
    expect(html).toContain("history-page-size");
    expect(html).toContain("1–10 of 15");
    expect(html).not.toContain("Unlock with Pro");
});

for (const account of [{ status: "loading" }, { status: "error", message: "x" }] as AccountState[]) {
    test(`account ${account.status} hides nothing`, () => {
        const html = render(account, mixed);
        expect(html).not.toContain("older than 2 weeks");
        expect(html).not.toContain("View your typing history");
        expect(html).toContain("history-sessions-panel");
    });
}
