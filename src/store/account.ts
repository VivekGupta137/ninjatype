import { atom } from "nanostores";
import { fetchMe, type AccountUser, type AdvertiserSummary } from "@/lib/accountApi";
import { cachePro } from "./customThemes";
import { devTier } from "@/lib/devTier";

export type AccountState =
    | { status: "loading" }
    | { status: "out" }
    | { status: "in"; user: AccountUser; pro: boolean; proUntil: string | null; source: string | null; trial?: boolean; renews?: boolean; trialEligible?: boolean; advertiser: AdvertiserSummary | null }
    | { status: "error"; message: string };

/** Current account. Read it after mount; it is `loading` on the server so markup matches. */
export const $account = atom<AccountState>({ status: "loading" });

export async function refreshAccount(): Promise<void> {
    const tier = import.meta.env.DEV ? devTier() : null;
    if (tier) {
        cachePro(tier === "pro");
        $account.set(tier === "guest" ? { status: "out" } : { status: "in", user: { id: "dev-user", name: `Dev ${tier}`, email: `${tier}@example.com`, emailVerified: true }, pro: tier === "pro", proUntil: null, source: null, advertiser: null });
        console.info(`[dev] Account tier "${tier}" with all Pro flags on. Use ?tier=off to reset.`);
        return;
    }
    try {
        const me = await fetchMe();
        cachePro(!!me.user && me.pro);
        $account.set(me.user ? { status: "in", user: me.user, pro: me.pro, proUntil: me.proUntil ?? null, source: me.source ?? null, trial: me.trial ?? false, renews: me.renews ?? false, trialEligible: me.trialEligible ?? true, advertiser: me.advertiser ?? null } : { status: "out" });
    } catch (error) {
        $account.set({ status: "error", message: error instanceof Error ? error.message : "Could not load your account." });
    }
}
