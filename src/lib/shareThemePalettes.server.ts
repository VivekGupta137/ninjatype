import { THEME_PALETTES, type ThemePalette } from '@/constants/themePalettes';
import { SHARE_THEME_IDS, type CardPalette, type CardPalettes } from './shareThemes';

const card = (p: ThemePalette): CardPalette => ({ bg: p.bg, surface: p.altBg, text: p.text, main: p.main, muted: p.subText, border: p.subAltText });

/** Server/build only: the same palettes `bun run themes` writes to public/themes/*.css, light and dark. */
export function loadCardPalettes(): CardPalettes {
    return Object.fromEntries(SHARE_THEME_IDS.map(theme => {
        const { native, dark, light } = THEME_PALETTES[theme];
        return [theme, { native, dark: card(dark), light: card(light) }];
    })) as CardPalettes;
}
