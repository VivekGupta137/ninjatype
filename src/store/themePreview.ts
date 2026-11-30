import { atom } from "nanostores";
import type { ThemeKey } from "@/constants/themes";

/**
 * Theme shown temporarily while a locked Pro theme is hovered or focused. Never persisted:
 * `null` means the saved theme applies. The page head (`CommonHead.astro`) applies it.
 */
export const $themePreview = atom<ThemeKey | null>(null);

export const startThemePreview = (key: ThemeKey) => $themePreview.set(key);

/** Ends a preview; pass the key so a late leave/blur from one tile can't cancel another tile's preview. */
export const endThemePreview = (key?: ThemeKey) => {
    if (key === undefined || $themePreview.get() === key) $themePreview.set(null);
};
