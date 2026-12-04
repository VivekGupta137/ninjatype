import { afterEach, expect, test } from "bun:test";
import { localeFromPath, tr } from "./appLocale";

const g = globalThis as Record<string, unknown>;
const savedDocument = g.document;
afterEach(() => { g.document = savedDocument; });

const page = (locale: string, json: string) => {
    g.document = { getElementById: (id: string) => (id === "nt-app-strings" ? { dataset: { locale }, textContent: json } : null) };
};

test("tr reads only the table embedded for the requested locale", () => {
    page("sv", JSON.stringify({ "Practice again": "Öva igen" }));
    expect(tr("sv", "Practice again", "Nochmal üben")).toBe("Öva igen");
    expect(tr("nl", "Practice again", "Nochmal üben")).toBe("Practice again");
    expect(tr("de", "Practice again", "Nochmal üben")).toBe("Nochmal üben");
    expect(tr("en", "Practice again", "Nochmal üben")).toBe("Practice again");
});

test("tr falls back to English when no table or bad JSON is present", () => {
    page("da", "{not json");
    expect(tr("da", "Start", "Los")).toBe("Start");
});

test("localeFromPath only matches shipped locale prefixes", () => {
    expect(localeFromPath("/fr/defi-dactylo/")).toBe("fr");
    expect(localeFromPath("/history/")).toBe("en");
    expect(localeFromPath("/french/")).toBe("en");
});
