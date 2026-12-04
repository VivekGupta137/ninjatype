import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { $colorMode } from "@/store/colorMode";
import type { ThemeMode } from "@/constants/themeSwatches";

/** Stored preference plus the mode actually rendered (read from <html data-theme> after mount, so SSR markup matches). */
export function useColorMode(): { preference: ReturnType<typeof $colorMode.get>; mode: ThemeMode | null } {
    const preference = useStore($colorMode);
    const [mode, setMode] = useState<ThemeMode | null>(null);
    useEffect(() => {
        const root = document.documentElement;
        const read = () => setMode(root.getAttribute("data-theme") === "light" ? "light" : "dark");
        read();
        const observer = new MutationObserver(read);
        observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
        return () => observer.disconnect();
    }, []);
    return { preference, mode };
}
