import { atom } from "nanostores";
import { fetchMe, type AccountUser, type AdvertiserSummary } from "@/lib/accountApi";
import { cachePro } from "./customThemes";

export type AccountState =
    | { status: "loading" }
    | { status: "out" }
    | { status: "in"; user: AccountUser; pro: boolean; proUntil: string | null; source: string | null; advertiser: AdvertiserSummary | null }
    | { status: "error"; message: string };

/** Current account. Read it after mount; it is `loading` on the server so markup matches. */
export const $account = atom<AccountState>({ status: "loading" });

export async function refreshAccount(): Promise<void> {
    try {
        const me = await fetchMe();
        cachePro(!!me.user && me.pro);
        $account.set(me.user ? { status: "in", user: me.user, pro: me.pro, proUntil: me.proUntil ?? null, source: me.source ?? null, advertiser: me.advertiser ?? null } : { status: "out" });
    } catch (error) {
        $account.set({ status: "error", message: error instanceof Error ? error.message : "Could not load your account." });
    }
}
