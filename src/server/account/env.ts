export interface Env {
    TURSO_DATABASE_URL: string;
    TURSO_AUTH_TOKEN?: string;
    BETTER_AUTH_SECRET: string;
    BETTER_AUTH_URL: string;
    ALLOWED_ORIGINS: string;
    /** Comma-separated emails that always get Pro (testing, staff). */
    PRO_GRANT_EMAILS?: string;
    /** Cloudflare Turnstile keys. Sign-up, password-reset and verification-resend requests need a valid token only when both are set (site key is public). */
    TURNSTILE_SECRET_KEY?: string;
    TURNSTILE_SITE_KEY?: string;
    /** Resend API key (secret). Turns on email verification for new accounts and password reset; required outside local dev. */
    RESEND_API_KEY?: string;
    /** Sender for account emails, on a Resend-verified domain. Defaults to "NinjaType <account@ninjatype.com>". */
    EMAIL_FROM?: string;
    /** Per-surface account gates ("false" turns one off without a deploy; default on). Multiplayer is read by the Pages function. */
    MULTIPLAYER_REQUIRE_ACCOUNT?: string;
    MATERIAL_REQUIRE_ACCOUNT?: string;
    LEARN_REQUIRE_ACCOUNT?: string;
    /** Shared HMAC secret for the signed `X-Ninja-User` header sent to the multiplayer worker. */
    ACCOUNT_LINK_SECRET?: string;
    /** Dodo Payments API key; checkout and the portal are disabled without it. */
    DODO_PAYMENTS_API_KEY?: string;
    /** Dodo Payments webhook signing secret (`whsec_...`); the billing webhook is disabled without it. */
    DODO_PAYMENTS_WEBHOOK_KEY?: string;
    /** "live_mode" for real payments; anything else uses the Dodo test environment. */
    DODO_PAYMENTS_ENVIRONMENT?: string;
    /** Dodo product ids of the two subscription plans. */
    DODO_PRODUCT_MONTHLY?: string;
    DODO_PRODUCT_YEARLY?: string;
    /** Dodo product ids of Teacher Premium ($5.99/mo, $50/yr, no trial). */
    DODO_PRODUCT_TEACHER_MONTHLY?: string;
    DODO_PRODUCT_TEACHER_YEARLY?: string;
    /** Comma-separated emails that always get Teacher Premium (testing, staff). */
    TEACHER_GRANT_EMAILS?: string;
    /** Comma-separated emails that get the Teacher School plan (5000 students). */
    TEACHER_SCHOOL_EMAILS?: string;
    /** Explicit opt-in for advertiser checkout; omitted by default in preview deployments. */
    ADVERTISER_CHECKOUT_ENABLED?: string;
    /** Dodo recurring sponsorship products, including any discount set on the product. */
    DODO_PRODUCT_AD_MONTH?: string;
    DODO_PRODUCT_AD_QUARTER?: string;
    DODO_PRODUCT_AD_YEAR?: string;
    /** Dodo one-time sponsored blog review product. */
    DODO_PRODUCT_REVIEW?: string;
}
