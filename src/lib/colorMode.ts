import type { ThemeMode } from "@/constants/themeSwatches";

/** What the visitor picked. "" = never chosen: each theme shows its native mode (keeps old behaviour). */
export type ColorModePreference = "" | "light" | "dark" | "system";
export const COLOR_MODE_KEY = "colorMode";
export const COLOR_MODE_PREFERENCES = ["light", "dark", "system"] as const;

export const isColorModePreference = (v: unknown): v is ColorModePreference => v === "" || v === "light" || v === "dark" || v === "system";

/** The mode to render: an explicit choice wins, "system" follows the OS, otherwise the theme's native mode. */
export function resolveColorMode(pref: ColorModePreference, native: ThemeMode, prefersLight: boolean): ThemeMode {
    if (pref === "light" || pref === "dark") return pref;
    if (pref === "system") return prefersLight ? "light" : "dark";
    return native;
}

/** Sets the resolved mode on <html> (`data-theme` drives the theme CSS and HeroUI tokens). */
export function setDocumentMode(doc: Document, mode: ThemeMode): void {
    const root = doc.documentElement;
    if (root.getAttribute("data-theme") !== mode) root.setAttribute("data-theme", mode);
}
