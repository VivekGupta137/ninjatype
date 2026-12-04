import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { variantLabel } from "./showcaseLabels";

const files = ["ComponentsShowcase.tsx", "FieldDemos.tsx", "ModalDemos.tsx", "FormDemos.tsx"].map(f => readFileSync(new URL(f, import.meta.url), "utf8"));

describe("/components/ showcase conventions", () => {
    test("labels variants consistently", () => {
        expect(variantLabel("secondary")).toBe("Secondary (default)");
        expect(variantLabel("outline")).toBe("Outline");
        expect(variantLabel("danger", "")).toBe("Danger");
    });
    test("uses showcase classes instead of inline styles (except token swatches)", () => {
        for (const src of files) expect(src.replace("style={{ background: `var(${t})` }}", "")).not.toContain("style={{");
    });
    test("uses kit progress, not raw HeroUI ProgressBar", () => {
        for (const src of files) expect(src).not.toContain("<ProgressBar");
    });
});
