/**
 * Server-side (and test) registration of every app string table.
 * Import only from Astro frontmatter or tests — never from a React island,
 * or every locale's strings ship to the browser again.
 */
import appFr from "@/i18n/app-fr";
import appIt from "@/i18n/app-it";
import appNl from "@/i18n/app-nl";
import appNo from "@/i18n/app-no";
import appDa from "@/i18n/app-da";
import appSv from "@/i18n/app-sv";
import appJa from "@/i18n/app-ja";
import appAr from "@/i18n/app-ar";
import { registerAppStrings, type AppStringTable, type LearnLocale, type TableLocale } from "@/lib/appLocale";

export const APP_STRING_TABLES: Record<TableLocale, AppStringTable> = {
    fr: appFr, it: appIt, nl: appNl, no: appNo, da: appDa, sv: appSv, ja: appJa, ar: appAr,
};

for (const [locale, table] of Object.entries(APP_STRING_TABLES)) registerAppStrings(locale as TableLocale, table);

/** JSON for the page's embedded table (`<` escaped so it cannot close the script element). */
export const appStringsJson = (locale: LearnLocale): string | null => {
    const table = APP_STRING_TABLES[locale as TableLocale];
    return table ? JSON.stringify(table).replace(/</g, "\\u003c") : null;
};
