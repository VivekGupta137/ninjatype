import type { CustomColors } from "@/lib/customTheme";
import type { ThemeKey } from "./themes";

/**
 * Source of truth for the built-in theme colours: every theme has a dark and a light palette.
 * `scripts/build-themes.ts` writes `public/themes/*.css` from this file (`bun run themes`); never edit the CSS by hand.
 * Palette roles follow the HeroUI theme model (see src/styles/global.css):
 *   bg = page background · altBg = surface (cards, keys, fields). Dark: surface lighter than bg. Light: surface is the
 *   brightest layer (near white) over a slightly tinted background, as in HeroUI's default light theme.
 * Monokai, Dracula, Nord, Solarized, One, GitHub, Gruvbox, Tokyo Night, Catppuccin, Material and Rosé Pine are derived from the Shiki
 *   `tm-themes` JSON (shikijs/textmate-grammars-themes): editor/surface/accent/terminal colours, nudged only as far as needed to meet the
 *   contrast tests. tm-themes has no light Monokai, Dracula, Nord or Tokyo Night, so those light palettes keep their official light variants.
 * Not imported by client code (it would add every palette to the bundle); the app only needs `THEME` in themes.ts.
 */
export type ThemeMode = "light" | "dark";
export type ThemePalette = CustomColors;
export interface ThemePalettes { native: ThemeMode; dark: ThemePalette; light: ThemePalette }

/** Compact palette: [bg, altBg, main, pipe, text, docText, subText, subAltText, error, errorExtra, colorfulError,
 *  colorfulErrorExtra, success, successExtra, starWhite, starGreen, starYellow, starOrange, starRed]. */
type Row = [string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string];
const KEYS = ["bg", "altBg", "main", "pipe", "text", "docText", "subText", "subAltText", "error", "errorExtra", "colorfulError",
    "colorfulErrorExtra", "success", "successExtra", "starWhite", "starGreen", "starYellow", "starOrange", "starRed"] as const;
const p = (row: Row): ThemePalette => Object.fromEntries(KEYS.map((k, i) => [k, row[i]])) as ThemePalette;

const STARS_DARK = ["#ffffff", "#10b981", "#fbbf24", "#f97316", "#ef4444"] as const;
const STARS_LIGHT = ["#71717a", "#047857", "#b45309", "#c2410c", "#dc2626"] as const;

export const THEME_PALETTES: Record<ThemeKey, ThemePalettes> = {
    amoled: {
        native: "dark",
        dark: p(["#000000", "#121212", "#e0e0e0", "#f3722c", "#ffffff", "#c0c0c0", "#808080", "#404040", "#ff6b6b", "#ee5a52", "#ff8787", "#ff9999", "#51cf66", "#37b24d", ...STARS_DARK]),
        light: p(["#f4f4f5", "#ffffff", "#18181b", "#ea580c", "#09090b", "#3f3f46", "#63636b", "#d4d4d8", "#d32424", "#b91c1c", "#e5484d", "#c62a2f", "#157d3c", "#166534", ...STARS_LIGHT]),
    },
    monokaiClassic: {
        native: "dark",
        dark: p(["#272822", "#414339", "#e6db74", "#66d9ef", "#f8f8f2", "#f8f8f2", "#b9bab4", "#88846f", "#f92672", "#fd971f", "#f92672", "#ae81ff", "#a6e22e", "#66d9ef", "#f8f8f2", "#a6e22e", "#b3b42b", "#fd971f", "#f92672"]),
        // Monokai Pro Light.
        light: p(["#faf4f2", "#fdfaf9", "#9b5700", "#1c7a93", "#29242a", "#29242a", "#625c5e", "#d6cfcd", "#c32c56", "#d0552a", "#e14775", "#a8304f", "#1d7750", "#269d69", "#857f81", "#1d7750", "#9b5700", "#c4501f", "#c32c56"]),
    },
    dracula: {
        native: "dark",
        dark: p(["#282a36", "#343746", "#ff79c6", "#8be9fd", "#f8f8f2", "#f8f8f2", "#bababa", "#6272a4", "#ff5555", "#ffb86c", "#ff5555", "#ff79c6", "#50fa7b", "#8be9fd", "#f8f8f2", "#50fa7b", "#f1fa8c", "#ffb86c", "#ff5555"]),
        // Alucard (official Dracula light).
        light: p(["#fffbeb", "#fffdf6", "#a3144d", "#036a96", "#1f1f1f", "#1f1f1f", "#59538a", "#d8d2bc", "#c0331f", "#a3144d", "#cb3a2a", "#644ac9", "#14710a", "#0f6b3c", "#6f6a92", "#14710a", "#846e15", "#a34d14", "#c0331f"]),
    },
    nord: {
        native: "dark",
        dark: p(["#2e3440", "#3b4252", "#88c0d0", "#81a1c1", "#d8dee9", "#d8dee9", "#b0b5bf", "#616e88", "#c7747c", "#d08770", "#c7747c", "#b48ead", "#a3be8c", "#88c0d0", "#d8dee9", "#a3be8c", "#ebcb8b", "#d08770", "#c7747c"]),
        // Snow Storm background with darkened Frost/Aurora accents for contrast.
        light: p(["#eceff4", "#f6f8fa", "#476890", "#3b7d8f", "#2e3440", "#3b4252", "#4c566a", "#c5cdd9", "#a54a54", "#b5603f", "#bf616a", "#8a6283", "#526e3b", "#3f7b78", "#6b768a", "#526e3b", "#8f6c1f", "#b5603f", "#a54a54"]),
    },
    solarized: {
        native: "dark",
        dark: p(["#002b36", "#003847", "#2aa198", "#268bd2", "#bdc6c7", "#bdc6c7", "#97a6a9", "#586e75", "#e04b48", "#cb4b16", "#e04b48", "#d33682", "#859900", "#2aa198", "#839496", "#859900", "#b58900", "#cb4b16", "#e04b48"]),
        // Solarized Light (base2 background, base3 surface).
        light: p(["#fdf6e3", "#eee8d5", "#1e6fa8", "#27948c", "#3e4c51", "#3e4c51", "#5c6464", "#dcdbce", "#d3302d", "#cb4b16", "#d3302d", "#d33682", "#657400", "#27948c", "#7c8d91", "#657400", "#a77e00", "#cb4b16", "#d3302d"]),
    },
    oneDark: {
        native: "dark",
        dark: p(["#282c34", "#343841", "#61afef", "#56b6c2", "#c7cbd4", "#c7cbd4", "#a4a8b1", "#495162", "#e05561", "#d19a66", "#e05561", "#c162de", "#8cc265", "#42b3c2", "#abb2bf", "#8cc265", "#d18f52", "#d19a66", "#e05561"]),
        // One Light.
        light: p(["#fafafa", "#eaeaeb", "#386ad5", "#0184bc", "#383a42", "#383a42", "#606266", "#cfd0d2", "#c0483d", "#986801", "#c0483d", "#a626a4", "#3d7a3c", "#0184bc", "#55575e", "#3d7a3c", "#b97f01", "#986801", "#c0483d"]),
    },
    githubDark: {
        native: "dark",
        dark: p(["#0d1117", "#161b22", "#58a6ff", "#79c0ff", "#e6edf3", "#e6edf3", "#a5abb1", "#8b949e", "#ff7b72", "#ffa657", "#ff7b72", "#bc8cff", "#3fb950", "#39c5cf", "#e6edf3", "#3fb950", "#d29922", "#ffa657", "#ff7b72"]),
        // GitHub Light.
        light: p(["#ffffff", "#f6f8fa", "#0969da", "#8250df", "#1f2328", "#1f2328", "#626568", "#cecfd0", "#cf222e", "#bc4c00", "#cf222e", "#8250df", "#116329", "#1b7c83", "#414448", "#116329", "#4d2d00", "#bc4c00", "#cf222e"]),
    },
    gruvbox: {
        native: "dark",
        dark: p(["#282828", "#3a3834", "#fabd2f", "#83a598", "#ebdbb2", "#ebdbb2", "#b3a98e", "#928374", "#fb4934", "#fe8019", "#fb4934", "#d3869b", "#b8bb26", "#8ec07c", "#ebdbb2", "#b8bb26", "#fabd2f", "#fe8019", "#fb4934"]),
        // Gruvbox Light (faded accents).
        light: p(["#fbf1c7", "#fdf9e6", "#915e10", "#076678", "#3c3836", "#3c3836", "#6c675a", "#d1c8a7", "#cc241d", "#af3a03", "#cc241d", "#8f3f71", "#6d6d13", "#609062", "#59544c", "#6d6d13", "#ac7a1a", "#af3a03", "#cc241d"]),
    },
    tokyoNight: {
        native: "dark",
        dark: p(["#1a1b26", "#272836", "#7aa2f7", "#7dcfff", "#b0b7d9", "#b0b7d9", "#9398b0", "#51597d", "#f7768e", "#ff9e64", "#f7768e", "#bb9af7", "#73daca", "#7dcfff", "#a9b1d6", "#73daca", "#e0af68", "#ff9e64", "#f7768e"]),
        // Tokyo Night Day.
        light: p(["#e1e2e7", "#eeeff2", "#235fc1", "#006a8f", "#343b58", "#3760bf", "#565f89", "#c4c8da", "#bf1c4d", "#b15c00", "#f52a65", "#7847bd", "#4f6a33", "#33635c", "#6d7396", "#4f6a33", "#7d6036", "#a35500", "#bf1c4d"]),
    },
    catppuccin: {
        native: "dark",
        dark: p(["#1e1e2e", "#313244", "#cba6f7", "#89b4fa", "#cdd6f4", "#cdd6f4", "#9ca3bc", "#9399b2", "#f38ba8", "#fab387", "#f38ba8", "#f5c2e7", "#a6e3a1", "#94e2d5", "#cdd6f4", "#a6e3a1", "#f9e2af", "#fab387", "#f38ba8"]),
        // Catppuccin Latte.
        light: p(["#eff1f5", "#e6e9ef", "#8839ef", "#1e66f5", "#464961", "#464961", "#606271", "#cbcdd6", "#d20f39", "#e0580a", "#d20f39", "#c563ab", "#317a21", "#179299", "#64677e", "#317a21", "#bb7718", "#e0580a", "#d20f39"]),
    },
    material: {
        native: "dark",
        dark: p(["#0f111a", "#1a1c25", "#c792ea", "#82aaff", "#babed8", "#babed8", "#878a9f", "#464b5d", "#f07178", "#f78c6c", "#f07178", "#c792ea", "#c3e88d", "#89ddff", "#babed8", "#c3e88d", "#ffcb6b", "#f78c6c", "#f07178"]),
        // Material Lighter.
        light: p(["#fafafa", "#eeeeee", "#9c3eda", "#6182b8", "#454f54", "#454f54", "#5f666a", "#e3e7e9", "#d33431", "#e36441", "#d33431", "#9c3eda", "#5d7639", "#32989f", "#808e94", "#5d7639", "#be7b18", "#e36441", "#d33431"]),
    },
    rosePine: {
        native: "dark",
        dark: p(["#191724", "#232034", "#ebbcba", "#c4a7e7", "#e0def4", "#e0def4", "#a4a2b6", "#6e6a86", "#eb6f92", "#ea9a97", "#eb6f92", "#c4a7e7", "#397a93", "#ebbcba", "#e0def4", "#397a93", "#f6c177", "#ea9a97", "#eb6f92"]),
        // Rosé Pine Dawn.
        light: p(["#faf4ed", "#fffaf3", "#9b5e5b", "#907aa9", "#4d486a", "#4d486a", "#6d697d", "#d6d0d3", "#9e576b", "#bd726f", "#9e576b", "#907aa9", "#286983", "#bd726f", "#6f6a8a", "#286983", "#b27728", "#bd726f", "#9e576b"]),
    },
    midnightTide: {
        native: "dark",
        dark: p(["#101c2b", "#1b2c40", "#7dd3fc", "#7dd3fc", "#edf5fc", "#edf5fc", "#adbed0", "#40556c", "#f87171", "#f87171", "#f87171", "#f87171", "#4ade80", "#4ade80", ...STARS_DARK]),
        light: p(["#e8f0f7", "#f8fbfe", "#03669c", "#03669c", "#0f1f30", "#0f1f30", "#465a70", "#c4d3e2", "#c62828", "#c62828", "#c62828", "#c62828", "#16753a", "#16753a", ...STARS_LIGHT]),
    },
    forestGlow: {
        native: "dark",
        dark: p(["#14231c", "#20362a", "#a3e6a2", "#a3e6a2", "#eef7ee", "#eef7ee", "#b2cbb8", "#47634e", "#f87171", "#f87171", "#f87171", "#f87171", "#4ade80", "#4ade80", ...STARS_DARK]),
        light: p(["#e9f1e8", "#f8fbf7", "#2b6f37", "#2b6f37", "#12241a", "#12241a", "#475e4f", "#c3d4c4", "#b42323", "#b42323", "#b42323", "#b42323", "#1d6f37", "#1d6f37", ...STARS_LIGHT]),
    },
    amberNight: {
        native: "dark",
        dark: p(["#211a18", "#342823", "#fbbf70", "#fbbf70", "#fff2e5", "#fff2e5", "#d2bcb0", "#70574b", "#f87171", "#f87171", "#f87171", "#f87171", "#4ade80", "#4ade80", ...STARS_DARK]),
        light: p(["#f6ece0", "#fffaf4", "#9a5205", "#9a5205", "#2e1f17", "#2e1f17", "#6a5243", "#e0cdbc", "#b42323", "#b42323", "#b42323", "#b42323", "#2a7039", "#2a7039", ...STARS_LIGHT]),
    },
    coralReef: {
        native: "dark",
        dark: p(["#0f2226", "#1b353a", "#ff9e8a", "#ff9e8a", "#eaf6f5", "#eaf6f5", "#a9c4c4", "#3f5f63", "#f87171", "#f87171", "#f87171", "#f87171", "#4ade80", "#4ade80", ...STARS_DARK]),
        light: p(["#e6f1f0", "#f8fcfc", "#b83c28", "#b83c28", "#0d2629", "#0d2629", "#445f62", "#c1d8d8", "#a3123a", "#a3123a", "#a3123a", "#a3123a", "#1b6f41", "#1b6f41", ...STARS_LIGHT]),
    },
    paperGarden: {
        native: "light",
        dark: p(["#13201a", "#1e2d25", "#8fd0a4", "#8fd0a4", "#e9f1e9", "#e9f1e9", "#a8bcac", "#3f5647", "#f08080", "#f08080", "#f08080", "#f08080", "#7fd18f", "#7fd18f", ...STARS_DARK]),
        light: p(["#f3f5ec", "#fbfcf8", "#285f40", "#285f40", "#1b3026", "#1b3026", "#475c4e", "#a6b6a5", "#a32626", "#a32626", "#a32626", "#a32626", "#216a39", "#216a39", ...STARS_LIGHT]),
    },
    latteLinen: {
        native: "light",
        dark: p(["#1f1813", "#2d231c", "#e0a37c", "#e0a37c", "#f6ece0", "#f6ece0", "#c4b2a2", "#5a4838", "#f08a7a", "#f08a7a", "#f08a7a", "#f08a7a", "#8fcf9a", "#8fcf9a", ...STARS_DARK]),
        light: p(["#f6f0e6", "#fdf9f3", "#8a4b2a", "#8a4b2a", "#33261d", "#33261d", "#665548", "#bfae9a", "#a32626", "#a32626", "#a32626", "#a32626", "#216a39", "#216a39", ...STARS_LIGHT]),
    },
    violetDusk: {
        native: "dark",
        dark: p(["#1b1428", "#30223f", "#d4a9ff", "#d4a9ff", "#f4ecff", "#f4ecff", "#bdadd1", "#79648f", "#ffa6bc", "#ffa6bc", "#ffa6bc", "#ffa6bc", "#9be7c4", "#9be7c4", "#ffffff", "#9be7c4", "#ffdf9a", "#ffb58c", "#ffa6bc"]),
        light: p(["#f0ebf7", "#fcfaff", "#7339b8", "#7339b8", "#22173a", "#22173a", "#5c4f74", "#d6cce6", "#b8235a", "#b8235a", "#b8235a", "#b8235a", "#17704d", "#17704d", ...STARS_LIGHT]),
    },
};
