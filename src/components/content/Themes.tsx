import { ColorSwatch, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { THEME, SELECTABLE_THEME_KEYS, availableTheme, isProTheme, type ThemeKey } from "@/constants/themes";
import { useEffect, useState, type PointerEvent } from "react";
import { useStore } from "@nanostores/react";
import { $config } from "@/store/config";
import { $activeCustomId, activeCustomTheme } from "@/store/customThemes";
import { $account, refreshAccount } from "@/store/account";
import { endThemePreview, startThemePreview } from "@/store/themePreview";
import KeyLink from "@/components/ui/KeyLink";
import "@/styles/ui.css";

/** Theme chooser: one keycap per theme, each with its main color. */
const Themes = () => {
    const { theme: storedTheme } = useStore($config);
    // Read after mount so server and client markup match.
    const [theme, setTheme] = useState<ThemeKey | null>(null);
    const customId = useStore($activeCustomId);
    const account = useStore($account);
    const [mounted, setMounted] = useState(false);
    const pro = mounted && account.status === "in" && account.pro;
    useEffect(() => { setMounted(true); }, []);
    const customActive = !!customId && !!theme && !!activeCustomTheme();
    useEffect(() => { setTheme(storedTheme); }, [storedTheme]);
    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    useEffect(() => () => endThemePreview(), []);

    // Mouse hover is delegated from the wrapper: the toggle buttons don't forward pointer events.
    const lockedKey = (target: EventTarget) => (target as Element).closest?.("[data-locked]")?.getAttribute("data-locked") as ThemeKey | null;
    const onPointerOver = (e: PointerEvent<HTMLDivElement>) => { const key = lockedKey(e.target); if (key && e.pointerType === "mouse") startThemePreview(key); };
    const onPointerOut = (e: PointerEvent<HTMLDivElement>) => {
        const key = lockedKey(e.target);
        if (key && lockedKey(e.relatedTarget ?? document.body) !== key) endThemePreview(key);
    };

    return (
        <div onPointerOver={onPointerOver} onPointerOut={onPointerOut}>
        <ToggleButtonGroup
            className="key-group theme-key-group not-prose"
            aria-label="Available themes"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={new Set(theme && !customActive ? [availableTheme(theme, pro)] : [])}
            onSelectionChange={keys => { const v = Array.from(keys)[0] as ThemeKey | undefined; if (v && (!isProTheme(v) || pro)) { $activeCustomId.set(""); $config.setKey("theme", v); } }}
        >
            {SELECTABLE_THEME_KEYS.map(key => {
                // Locked Pro tiles stay hoverable/focusable so free users can preview them; selecting is still blocked above.
                const locked = isProTheme(key) && !pro;
                const preview = locked ? {
                    onFocus: () => startThemePreview(key), onBlur: () => endThemePreview(key),
                    // Not aria-disabled: HeroUI gives that pointer-events: none, which would block the hover preview.
                    "aria-description": "Pro theme. Preview only", "data-locked": key,
                } : {};
                return (
                    <ToggleButton key={key} id={key} className="key-btn key-btn--ghost theme-key" {...preview}>
                        <ColorSwatch color={THEME[key].colors.main} colorName={THEME[key].label} size="xs" shape="circle" />
                        {THEME[key].label}{isProTheme(key) ? " · Pro" : ""}
                    </ToggleButton>
                );
            })}
        </ToggleButtonGroup>
        {!pro && <p>Hover or focus a Pro theme to preview it. Using it requires an active subscription. <KeyLink href="/pro/" size="sm" variant="ghost">Explore Pro</KeyLink></p>}
        </div>
    );
};

export default Themes;
