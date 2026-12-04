import { betterAuth } from "better-auth";
import { captcha } from "better-auth/plugins";
import type { Client } from "@libsql/client";
import { LibsqlDialect } from "./libsqlDialect";
import type { Env } from "./env";
import { emailConfigured, resendSender, resetPasswordEmail, verificationEmail, type SendEmail } from "./email";

const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
const isLocalDev = (env: Pick<Env, "BETTER_AUTH_URL">) => LOCAL_ORIGIN.test(env.BETTER_AUTH_URL);

/** Bot protection for account creation is on only when both Turnstile keys are configured. */
export const signupCaptchaSiteKey = (env: Pick<Env, "TURNSTILE_SECRET_KEY" | "TURNSTILE_SITE_KEY">) =>
    env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY ? env.TURNSTILE_SITE_KEY : null;

export const origins = (env: Pick<Env, "ALLOWED_ORIGINS">) => env.ALLOWED_ORIGINS.split(",").map(o => o.trim()).filter(Boolean);

/** Configured origins, plus any localhost / 127.0.0.1 port when running locally (dev server ports vary). */
export const isAllowedOrigin = (env: Pick<Env, "ALLOWED_ORIGINS" | "BETTER_AUTH_URL">, origin: string) =>
    origins(env).includes(origin) || (isLocalDev(env) && LOCAL_ORIGIN.test(origin));

/** Turnstile action per protected endpoint; the widget's `action` must match (test keys report no action). */
export const CAPTCHA_ACTIONS = { "/sign-up/email": "signup", "/request-password-reset": "reset", "/send-verification-email": "verify" } as const;
export type CaptchaAction = (typeof CAPTCHA_ACTIONS)[keyof typeof CAPTCHA_ACTIONS];

/** Every request that sends email (or creates an account) needs a fresh Turnstile token. One plugin per endpoint so each checks its own action. */
function captchaPlugins(env: Env) {
    if (!signupCaptchaSiteKey(env)) return [];
    const testKey = /^[123]x0{10}/.test(env.TURNSTILE_SITE_KEY ?? "");
    return Object.entries(CAPTCHA_ACTIONS).map(([endpoint, action], i) => ({
        ...captcha({ provider: "cloudflare-turnstile", secretKey: env.TURNSTILE_SECRET_KEY!, endpoints: [endpoint], ...(testKey ? {} : { expectedAction: action }) }),
        id: i === 0 ? "captcha" : `captcha-${action}`,
    }));
}

export interface AuthDeps {
    /** Defaults to Resend when `RESEND_API_KEY` is set. */
    sendEmail?: SendEmail;
    /** Cloudflare `waitUntil`: sends email after the response so timing does not reveal whether an address has an account. */
    waitUntil?: (promise: Promise<unknown>) => void;
}

/** Builds the Better Auth instance for one request (Workers have no module-level env or long-lived DB handle). */
export function createAuth(env: Env, client: Client, deps: AuthDeps = {}) {
    const sendEmail = deps.sendEmail ?? (emailConfigured(env) ? resendSender(env) : undefined);
    return betterAuth({
        database: { dialect: new LibsqlDialect(client), type: "sqlite" },
        secret: env.BETTER_AUTH_SECRET,
        baseURL: env.BETTER_AUTH_URL,
        trustedOrigins: isLocalDev(env) ? [...origins(env), "http://localhost:*", "http://127.0.0.1:*"] : origins(env),
        // Email + password. With an email sender, new accounts must confirm their address before signing in, and passwords can be reset by email.
        emailAndPassword: {
            enabled: true, minPasswordLength: 10, maxPasswordLength: 128,
            autoSignIn: !sendEmail,
            requireEmailVerification: !!sendEmail,
            resetPasswordTokenExpiresIn: 60 * 60,
            revokeSessionsOnPasswordReset: true,
            ...(sendEmail ? { sendResetPassword: async ({ user, url }) => sendEmail(resetPasswordEmail(user.email, user.name, url)) } : {}),
        },
        emailVerification: sendEmail ? {
            sendOnSignUp: true,
            // Sign-in has no Turnstile, so it never sends mail; unverified users resend from a captcha-protected form.
            sendOnSignIn: false,
            autoSignInAfterVerification: true,
            expiresIn: 60 * 60 * 24,
            sendVerificationEmail: async ({ user, url }) => sendEmail(verificationEmail(user.email, user.name, url)),
        } : undefined,
        // Isolates do not share memory, so keep rate-limit counters in the database. Email-sending routes get a tighter per-IP budget.
        rateLimit: {
            enabled: true, storage: "database", window: 60, max: 30,
            customRules: { "/request-password-reset": { window: 60 * 15, max: 5 }, "/send-verification-email": { window: 60 * 15, max: 5 }, "/reset-password": { window: 60 * 15, max: 10 } },
        },
        // Turnstile on account creation and on every route that sends email (sign-in stays frictionless; it is rate limited above).
        plugins: captchaPlugins(env),
        user: { deleteUser: { enabled: true } },
        session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
        // Cloudflare sets cf-connecting-ip; without it every visitor would share one rate-limit bucket.
        // Better Auth otherwise introspects the whole schema (sqlite_master + pragma_table_info) on the first call of every
        // instance; we build one instance per request, so that ran on every request. Migrations are applied by scripts/apply-account-migrations.mjs.
        advanced: { database: { validateSchema: false }, ...(deps.waitUntil ? { backgroundTasks: { handler: deps.waitUntil } } : {}), useSecureCookies: env.BETTER_AUTH_URL.startsWith("https://"), ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    });
}
export type Auth = ReturnType<typeof createAuth>;
