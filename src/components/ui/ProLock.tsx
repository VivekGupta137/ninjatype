import { type ReactNode, useEffect, useRef } from "react";
import KeyLink from "./KeyLink";
import { Star } from "lucide-react";
import { useEntitlement } from "@/hooks/useEntitlement";
import type { ProFeature } from "@/lib/entitlements";
import { rememberProClick, trackProView } from "@/lib/proEvents";
import { tr, type LearnLocale } from "@/lib/appLocale";
import "@/styles/ui.css";

export function ProUpgradeLink({ feature, children, locale = "en" }: { feature: ProFeature; children?: ReactNode; locale?: LearnLocale }) {
    const ref = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        if (typeof IntersectionObserver === "undefined") { trackProView(element, feature); return; }
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                trackProView(element, feature);
                observer.disconnect();
            }
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [feature]);
    return (
        <KeyLink ref={ref} href="/pro/" variant="primary" className="pro-upgrade" onClick={() => rememberProClick(feature)}>
            <Star className="pro-upgrade-star" size={14} fill="currentColor" aria-hidden="true" />
            {children ?? tr(locale, "Unlock with Pro", "Mit Pro freischalten")}
        </KeyLink>
    );
}

/** Only the sample is rendered when locked. Never pass real data into the preview. */
export function ProLockPreview({ feature, title, preview, locale = "en", exampleLabel = tr(locale, "Example", "Beispiel"), includedLabel = tr(locale, "Included with Pro", "In Pro enthalten"), upgradeLabel }: {
    feature: ProFeature; title: string; preview?: ReactNode; locale?: LearnLocale; exampleLabel?: string; includedLabel?: string; upgradeLabel?: string;
}) {
    return (
        <div className="pro-lock">
            {preview && <div className="pro-lock-preview" inert aria-hidden="true">{preview}</div>}
            <div className="pro-lock-message">
                <span className="pro-lock-caption">{preview ? `${exampleLabel} · ${includedLabel}` : includedLabel}</span>
                <strong>{title}</strong>
                <ProUpgradeLink feature={feature} locale={locale}>{upgradeLabel}</ProUpgradeLink>
            </div>
        </div>
    );
}

export default function ProLock({ children, ...props }: Parameters<typeof ProLockPreview>[0] & { children: ReactNode }) {
    const { locked } = useEntitlement(props.feature);
    return locked ? <ProLockPreview {...props} /> : <>{children}</>;
}
