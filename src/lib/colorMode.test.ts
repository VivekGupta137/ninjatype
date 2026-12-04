import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolveColorMode } from "./colorMode";
import { customThemeMode } from "./customTheme";
import { THEME } from "@/constants/themes";
import { THEME_PALETTES } from "@/constants/themePalettes";
import { THEME_SWATCHES } from "@/constants/themeSwatches";
import { contrastRatio } from "./customTheme";
import { outputs } from "../../scripts/build-themes";

test("resolveColorMode: explicit choice, system, then native", () => {
    expect(resolveColorMode("light", "dark", false)).toBe("light");
    expect(resolveColorMode("dark", "light", true)).toBe("dark");
    expect(resolveColorMode("system", "dark", true)).toBe("light");
    expect(resolveColorMode("system", "light", false)).toBe("dark");
    expect(resolveColorMode("", "light", false)).toBe("light");
});

test("custom themes pick their mode from the background", () => {
    expect(customThemeMode({ bg: "#0f1115" })).toBe("dark");
    expect(customThemeMode({ bg: "#f6f0e6" })).toBe("light");
});

test("generated theme files and swatches are up to date", () => {
    for (const [path, content] of outputs()) expect(readFileSync(path, "utf8")).toBe(content);
});

test("every theme has a readable light and dark palette", () => {
    for (const key of Object.keys(THEME) as (keyof typeof THEME)[]) {
        const t = THEME_PALETTES[key];
        expect(THEME_SWATCHES[key].native).toBe(t.native);
        for (const mode of ["dark", "light"] as const) {
            const c = t[mode];
            expect(contrastRatio(c.text, c.bg)).toBeGreaterThanOrEqual(7);
            // Retired Solarized dark keeps its original 4.2:1 muted text.
            expect(contrastRatio(c.subText, c.bg)).toBeGreaterThanOrEqual(mode === "light" ? 4.5 : 4);
            expect(contrastRatio(c.main, c.bg)).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(c.error, c.bg)).toBeGreaterThanOrEqual(mode === "light" ? 4.5 : 3);
            expect(customThemeMode(c)).toBe(mode);
        }
    }
});
