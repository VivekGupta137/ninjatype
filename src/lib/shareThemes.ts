import { THEME } from '@/constants/themes';

// Stable wire IDs: never reorder; append new themes to preserve existing links (single base-36 digit: max 36).
export const SHARE_THEME_IDS = ['amoled', 'monokaiClassic', 'dracula', 'nord', 'solarized', 'oneDark', 'githubDark', 'gruvbox', 'tokyoNight', 'catppuccin', 'material', 'rosePine', 'violetDusk',
    'midnightTide', 'forestGlow', 'amberNight', 'coralReef', 'paperGarden', 'latteLinen'] as const;
export type ShareTheme = typeof SHARE_THEME_IDS[number];
export type ShareThemeMode = 'light' | 'dark';
export type CardPalette = { bg: string; surface: string; text: string; main: string; muted: string; border: string };
export type CardThemePalettes = { native: ShareThemeMode; dark: CardPalette; light: CardPalette };
export type CardPalettes = Record<ShareTheme, CardThemePalettes>;
export const isShareTheme = (value: unknown): value is ShareTheme => typeof value === 'string' && (SHARE_THEME_IDS as readonly string[]).includes(value);
export const isShareThemeMode = (value: unknown): value is ShareThemeMode => value === 'light' || value === 'dark';
export const DEFAULT_CARD_PALETTE: CardPalette = { ...THEME.amoled.colors, surface: '#121212', muted: '#808080', border: '#404040' };

/** The card colours for a theme; `mode` omitted = the theme's native variant (what old links rendered). */
export function cardPalette(palettes: CardPalettes, theme: ShareTheme = 'amoled', mode?: ShareThemeMode): CardPalette {
    const entry = palettes[theme];
    return entry[mode ?? entry.native];
}
