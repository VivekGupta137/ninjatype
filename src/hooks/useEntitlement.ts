import { useEffect, useLayoutEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { entitlementFor, FEATURES, type ProFeature } from "@/lib/entitlements";
import { $account, refreshAccount } from "@/store/account";
import { cachedPro } from "@/store/customThemes";

// Apply the cached Pro flag before first paint so Pro users never see the Free state flash.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useEntitlement(feature: ProFeature) {
    const account = useStore($account);
    const [lastPro, setLastPro] = useState(false);
    useEffect(() => {
        if (FEATURES[feature].enabled && $account.get().status === "loading") void refreshAccount();
    }, [feature]);
    useBeforePaint(() => {
        setLastPro(account.status === "in" ? account.pro : account.status === "out" ? false : cachedPro());
    }, [account]);
    return entitlementFor(feature, account, lastPro);
}
