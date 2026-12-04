import { persistentAtom } from "@nanostores/persistent";
import { COLOR_MODE_KEY, isColorModePreference, type ColorModePreference } from "@/lib/colorMode";

/** Light / dark / system preference, stored apart from the theme so every theme keeps both variants. */
export const $colorMode = persistentAtom<ColorModePreference>(COLOR_MODE_KEY, "", {
    encode: v => v,
    decode: v => (isColorModePreference(v) ? v : ""),
});
