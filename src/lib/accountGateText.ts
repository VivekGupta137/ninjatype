import { tr, type LearnLocale } from "@/lib/appLocale";

/** Localised labels for `RequireAccount` (strings live in `src/i18n/app-*.ts`; German is inline). */
export function gateLabels(locale: LearnLocale = "en") {
    return {
        freeAccount: tr(locale, "Free account", "Kostenloses Konto"),
        signUp: tr(locale, "Create a free account", "Kostenloses Konto erstellen"),
        signIn: tr(locale, "Sign in", "Anmelden"),
        verifyTitle: tr(locale, "Please verify your email", "Bitte bestätige deine E-Mail"),
        retry: tr(locale, "Try again", "Erneut versuchen"),
        error: tr(locale, "We couldn't load your account right now. Please try again in a moment.", "Dein Konto konnte gerade nicht geladen werden. Bitte versuche es gleich noch einmal."),
    };
}
