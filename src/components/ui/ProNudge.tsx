import { useEffect, useState, type ReactNode } from "react";
import { useEntitlement } from "@/hooks/useEntitlement";
import type { ProFeature } from "@/lib/entitlements";
import { claimProNudge, dismissProNudge } from "@/lib/proNudge";
import { tr, type LearnLocale } from "@/lib/appLocale";
import KeyButton from "./KeyButton";
import { ProUpgradeLink } from "./ProLock";

export default function ProNudge({ feature, children, locale = "en" }: { feature: ProFeature; children: ReactNode; locale?: LearnLocale }) {
    const { locked } = useEntitlement(feature);
    const [show, setShow] = useState(false);
    useEffect(() => { if (locked && claimProNudge()) setShow(true); }, [locked]);
    if (!locked || !show) return null;
    return <aside className="pro-nudge"><span>{children}</span><ProUpgradeLink feature={feature} locale={locale} /><KeyButton variant="ghost" size="sm" onPress={() => { dismissProNudge(); setShow(false); }}>{tr(locale, "Dismiss", "Ausblenden")}</KeyButton></aside>;
}
