/**
 * Lightweight locale runtime shared by every React island: the locale list,
 * `tr()`, URL detection and per-locale routes.
 *
 * It deliberately imports no translation tables or lesson data, so English
 * pages do not download other languages' app strings. Tables reach `tr()` two ways:
 * - server: `src/lib/appStringsServer.ts` registers all tables (imported by BaseLayout);
 * - browser: BaseLayout embeds only the current locale's table as JSON
 *   (`<script type="application/json" id="nt-app-strings" data-locale="fr">`).
 *
 * Lesson data and keyboard layouts stay in `learnLocale.ts`.
 *
 * @module appLocale
 */
import type { FingerType } from "@/constants/fingerKeys";

export type LearnLocale = "en" | "de" | "fr" | "it" | "nl" | "no" | "da" | "sv" | "ja" | "ar";

export const LEARN_LOCALES: readonly LearnLocale[] = ["en", "de", "fr", "it", "nl", "no", "da", "sv", "ja", "ar"];

/** Locales whose app strings come from a table (German passes its strings inline). */
export type TableLocale = Exclude<LearnLocale, "en" | "de">;
export type AppStringTable = Readonly<Record<string, string>>;

export const APP_STRINGS_ELEMENT_ID = "nt-app-strings";

const tables = new Map<LearnLocale, AppStringTable>();

/** Make a locale's chrome table available to `tr()` (server registration and tests). */
export const registerAppStrings = (locale: TableLocale, table: AppStringTable) => { tables.set(locale, table); };

/** Read the table embedded in the current page, if it belongs to `locale`. */
const embeddedTable = (locale: LearnLocale): AppStringTable | undefined => {
    if (typeof document === "undefined") return undefined;
    const element = document.getElementById(APP_STRINGS_ELEMENT_ID);
    if (!element || element.dataset.locale !== locale) return undefined;
    try {
        const table = JSON.parse(element.textContent || "{}") as AppStringTable;
        tables.set(locale, table);
        return table;
    } catch {
        return undefined;
    }
};

/** Inline string helper. German passes its own string; other locales use their translation table and fall back to English. */
export const tr = (locale: LearnLocale, en: string, de: string) => {
    if (locale === "de") return de;
    if (locale === "en") return en;
    return (tables.get(locale) ?? embeddedTable(locale))?.[en] ?? en;
};

/** Locale from a URL path (first segment), English for the root tree. */
export const localeFromPath = (pathname: string): LearnLocale => {
    const segment = pathname.split("/")[1];
    return LEARN_LOCALES.find(l => l !== "en" && l === segment) ?? "en";
};

/** Client-only locale from the URL path (used by nanostores, never during SSR). */
export const clientLocale = (): LearnLocale => {
    const pathname = typeof window !== "undefined" ? window.location?.pathname : undefined;
    return typeof pathname === "string" ? localeFromPath(pathname) : "en";
};

type Routes = { practice: string; learn: string; race: string; ghost: string };

const ROUTES: Record<LearnLocale, Routes> = {
    en: { practice: "/", learn: "/learn/", race: "/multiplayer-typing-race/", ghost: "/ghost-race/" },
    de: { practice: "/de/tippgeschwindigkeitstest/", learn: "/de/tippen-lernen/", race: "/de/tipp-rennen/", ghost: "/de/tippgeschwindigkeit-ueben/" },
    fr: { practice: "/fr/test-de-vitesse-de-frappe/", learn: "/fr/apprendre-a-taper-au-clavier/", race: "/fr/defi-dactylo/", ghost: "/fr/exercices-de-dactylographie/" },
    it: { practice: "/it/test-di-dattilografia/", learn: "/it/dattilografia/", race: "/it/gara-di-dattilografia/", ghost: "/it/esercizi-di-dattilografia/" },
    nl: { practice: "/nl/typsnelheid-test/", learn: "/nl/blind-typen/", race: "/nl/blind-typen-wedstrijd/", ghost: "/nl/blind-typen-oefenen/" },
    no: { practice: "/no/skrivetest/", learn: "/no/touch-typing/", race: "/no/skrivekonkurranse/", ghost: "/no/ord-i-minuttet/" },
    da: { practice: "/da/skrivehastighedstest/", learn: "/da/maskinskrivning/", race: "/da/skrivekonkurrence/", ghost: "/da/skrivetest-spil/" },
    sv: { practice: "/sv/skrivhastighetstest/", learn: "/sv/tangentbordstraning/", race: "/sv/skrivtavling/", ghost: "/sv/ova-skrivhastighet/" },
    ja: { practice: "/ja/typing-test/", learn: "/ja/typing-practice/", race: "/ja/taisen-taipingu/", ghost: "/ja/taipingu-geemu/" },
    ar: { practice: "/ar/typing-test/", learn: "/ar/learn-typing/", race: "/ar/multiplayer-typing-race/", ghost: "/ar/typing-race/" },
};

const routesFor = (locale: LearnLocale) => ROUTES[locale] ?? ROUTES.en;

/** Learn hub URL in the given locale. */
export const learnHrefFor = (locale: LearnLocale) => routesFor(locale).learn;

/** Lesson URL for a finger in the given locale. */
export const fingerHrefFor = (locale: LearnLocale, finger: FingerType) =>
    locale === "en" ? `/learn/fingers/${finger}/` : `${learnHrefFor(locale)}${finger}/`;

/** Practice URL in the given locale. */
export const practiceHrefFor = (locale: LearnLocale) => routesFor(locale).practice;

/** Multiplayer race URL in the given locale. */
export const raceHrefFor = (locale: LearnLocale) => routesFor(locale).race;

/** Ghost Race URL in the given locale. */
export const ghostHrefFor = (locale: LearnLocale) => routesFor(locale).ghost;

/** Practice dictionary key for the locale (matches WORD_TYPES). */
export const dictionaryFor = (locale: LearnLocale) => (locale === "en" ? "1k" : `${locale}-1k`);
