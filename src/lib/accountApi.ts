/** Thin fetch client for the account worker (`workers/account`): Better Auth routes + `/api/me`. */
export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 128;

/** `emailVerified` is true when the address is confirmed, or when verification is switched off for the environment. */
export interface AccountUser { id: string; name: string; email: string; emailVerified: boolean }
import type { AdvertiserDetails, AdvertiserStatus } from "./advertiserForm";
import type { StudentLink, TeacherMe } from "./teacher/types";
import type { OrderKind, TermId } from "./adPlans";

export interface AdvertiserSummary { brand: string; orders: Partial<Record<OrderKind, AdvertiserStatus>> }
export interface AdvertiserRecord extends AdvertiserDetails { id: string; kind: OrderKind; term: TermId | null; priceUsd: number; deal: boolean; status: AdvertiserStatus; reviewNote: string | null; checkoutLocked: boolean; paidAt: string | null; billingStatus: string | null; billingPeriodEnd: string | null; cancelAtPeriodEnd: boolean }
export interface Me { user: AccountUser | null; advertiser?: AdvertiserSummary | null; pro: boolean; proUntil?: string | null; source?: "dodo" | "grant" | null; trial?: boolean; renews?: boolean; trialEligible?: boolean; teacher?: TeacherMe | null; teacherLink?: StudentLink | null }

/** Astro's dev server only forwards proxied API paths that end in "/"; the vite proxy strips it again. */
const apiPath = (path: string) => {
    if (!import.meta.env.DEV) return path;
    const [pathname, query] = path.split("?");
    return `${pathname.endsWith("/") ? pathname : `${pathname}/`}${query ? `?${query}` : ""}`;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns a user-facing message for the first problem, or null when the form is valid. */
export function validateCredentials(input: { email: string; password: string; name?: string }, mode: "signIn" | "signUp"): string | null {
    if (!EMAIL.test(input.email.trim())) return "Enter a valid email address.";
    if (mode === "signUp" && !(input.name ?? "").trim()) return "Enter a display name.";
    if (input.password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
    if (input.password.length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters for your password.`;
    return null;
}

const FRIENDLY: Record<string, string> = {
    USER_ALREADY_EXISTS: "An account with this email already exists. Sign in instead.",
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Sign in instead.",
    INVALID_EMAIL_OR_PASSWORD: "Email or password is incorrect.",
    PASSWORD_TOO_SHORT: `Use at least ${MIN_PASSWORD} characters for your password.`,
    INVALID_PASSWORD: "That password is not correct.",
    INVALID_TOKEN: "This link is invalid or was already used. Request a new one.",
    TOKEN_EXPIRED: "This link has expired. Request a new one.",
};

/** Sign-in with an address that has not been confirmed yet. The UI offers to resend the verification email. */
export class EmailNotVerifiedError extends Error { constructor() { super("Confirm your email first. Check your inbox for the link we sent."); } }

/** The Turnstile check was missing, expired or rejected; the widget must be redone before retrying. */
export class CaptchaError extends Error { constructor() { super("Security check failed. Complete it again and retry."); } }

/** Public auth settings: the Turnstile site key (null when bot protection is off) and whether account emails are sent. */
export interface AuthConfig { signupCaptchaSiteKey: string | null; emailVerification: boolean; gates: { material: boolean; learn: boolean } }
let authConfig: Promise<AuthConfig> | undefined;
export function fetchAuthConfig(): Promise<AuthConfig> {
    authConfig ??= fetch(apiPath("/api/auth-config"), { credentials: "include", cache: "no-store" })
        .then(async r => {
            const data = r.ok ? ((await r.json()) as Partial<AuthConfig>) : {};
            return { signupCaptchaSiteKey: data.signupCaptchaSiteKey ?? null, emailVerification: !!data.emailVerification, gates: { material: data.gates?.material !== false, learn: data.gates?.learn !== false } };
        })
        .catch(() => { authConfig = undefined; return { signupCaptchaSiteKey: null, emailVerification: false, gates: { material: true, learn: true } }; });
    return authConfig;
}
export const fetchSignupCaptchaKey = () => fetchAuthConfig().then(c => c.signupCaptchaSiteKey);

const captchaHeader = (token?: string): Record<string, string> => token ? { "x-captcha-response": token } : {};

async function post<T = unknown>(path: string, body: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
    const res = await fetch(apiPath(`/api/auth/${path}`), { method: "POST", credentials: "include", headers: { "content-type": "application/json", ...extraHeaders }, body: JSON.stringify(body) });
    if (res.ok) return (await res.json().catch(() => ({}))) as T;
    const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    if (data.code === "MISSING_RESPONSE" || data.code === "VERIFICATION_FAILED") throw new CaptchaError();
    if (data.code === "EMAIL_NOT_VERIFIED") throw new EmailNotVerifiedError();
    if (res.status === 429) throw new Error("Too many attempts. Wait a minute and try again.");
    throw new Error((data.code && FRIENDLY[data.code]) || data.message || "Something went wrong. Try again.");
}

export async function fetchMe(): Promise<Me> {
    const res = await fetch(apiPath("/api/me"), { credentials: "include", cache: "no-store" });
    if (!res.ok) throw new Error("Could not load your account.");
    return (await res.json()) as Me;
}
/** Same-site path the verification link returns to; Better Auth appends `?error=…` when the link is bad. */
export const verifiedCallback = (path = "/account/") => `${path}${path.includes("?") ? "&" : "?"}verified=1`;

/**
 * Creates the account. Resolves `{ verify: true }` when the address must be confirmed first (no session yet; a link was emailed).
 * For privacy the server answers the same way when the email already has an account.
 */
export async function signUp(email: string, password: string, name: string, captchaToken?: string, callbackURL = verifiedCallback()): Promise<{ verify: boolean }> {
    const data = await post<{ token?: string | null }>("sign-up/email", { email: email.trim(), password, name: name.trim(), callbackURL }, captchaHeader(captchaToken));
    return { verify: !data.token };
}
export const signIn = (email: string, password: string) => post("sign-in/email", { email: email.trim(), password }).then(() => undefined);
export const signOut = () => post("sign-out", {}).then(() => undefined);
/** Emails a new confirmation link (no-op on the server for unknown or already-confirmed addresses). */
export const resendVerification = (email: string, captchaToken?: string, callbackURL = verifiedCallback()) =>
    post("send-verification-email", { email: email.trim(), callbackURL }, captchaHeader(captchaToken)).then(() => undefined);
/** Emails a password-reset link. Always succeeds for well-formed addresses so it cannot reveal which emails have accounts. */
export const requestPasswordReset = (email: string, captchaToken?: string) =>
    post("request-password-reset", { email: email.trim(), redirectTo: "/account/?mode=reset" }, captchaHeader(captchaToken)).then(() => undefined);
/** Sets a new password with the token from the reset link. Signs out every other session. */
export const resetPassword = (newPassword: string, token: string) => post("reset-password", { newPassword, token }).then(() => undefined);
/** Opens Dodo Payments checkout (plan) or the Customer Portal for an existing subscriber. Resolves to the URL to redirect to. */
async function billingUrl(path: string, body?: unknown): Promise<string> {
    const res = await fetch(apiPath(path), { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
    if (res.status === 503) throw new Error("Paid plans are not open yet.");
    if (res.status === 409) throw new Error("You already have a subscription. Manage it from the billing portal.");
    if (!res.ok) throw new Error("Could not open billing. Try again.");
    return ((await res.json()) as { url: string }).url;
}
export const checkoutUrl = (plan: "monthly" | "yearly") => billingUrl("/api/billing/checkout", { plan });
/** After returning from checkout: asks the server to pull the subscription from Dodo so Pro turns on without waiting for the webhook. */
export async function confirmSubscription(subscriptionId: string): Promise<boolean> {
    try {
        const res = await fetch(apiPath("/api/billing/confirm"), { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscriptionId }) });
        return res.ok;
    } catch { return false; }
}
export const portalUrl = () => billingUrl("/api/billing/portal");
export const deleteAccount = (password: string) => post("delete-user", { password }).then(() => undefined);

/** History sync endpoints (`/api/sync`). 409 means history was cleared on another device. */
export interface SyncPull { sessions: unknown[]; days: string[]; clearedAt: number; cursor: number; more: boolean }
export class SyncClearedError extends Error { constructor(public clearedAt: number) { super("History was cleared on another device."); } }

export async function syncPull(since: number): Promise<SyncPull> {
    const res = await fetch(apiPath(`/api/sync?since=${since}`), { credentials: "include", cache: "no-store" });
    if (!res.ok) throw new Error(res.status === 401 ? "Sign in to sync." : res.status === 402 ? "History sync is a Pro feature." : "Could not sync history.");
    return res.json();
}
export async function syncPush(body: { sessions: unknown[]; days: string[]; clearedSeen: number }): Promise<void> {
    const res = await fetch(apiPath("/api/sync"), { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 409) throw new SyncClearedError(((await res.json().catch(() => ({}))) as { clearedAt?: number }).clearedAt ?? 0);
    if (!res.ok) throw new Error(res.status === 402 ? "History sync is a Pro feature." : "Could not sync history.");
}
export async function syncClear(): Promise<number> {
    const res = await fetch(apiPath("/api/sync"), { method: "DELETE", credentials: "include" });
    if (!res.ok) throw new Error("Could not clear cloud history.");
    return ((await res.json()) as { clearedAt: number }).clearedAt;
}

/** Lesson sync (`/api/learn-sync`): send this device's progress and attempts, get the merged copy back. */
export async function learnSyncPost(doc: unknown): Promise<unknown> {
    const res = await fetch(apiPath("/api/learn-sync"), { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(doc) });
    if (!res.ok) throw new Error(res.status === 402 ? "Lesson sync is a Pro feature." : "Could not sync lessons.");
    return ((await res.json()) as { doc: unknown }).doc;
}
export async function learnSyncClear(): Promise<void> {
    const res = await fetch(apiPath("/api/learn-sync"), { method: "DELETE", credentials: "include" });
    if (!res.ok) throw new Error("Could not clear cloud lessons.");
}

/** Advertiser orders (`/api/advertiser`): details + plan, one-time checkout, submit for review, and confirmation after returning from checkout. */
export class FieldError extends Error { constructor(message: string, public fields: Record<string, string>) { super(message); } }
const postJson = (path: string, body: unknown) => fetch(apiPath(path), { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export async function enableAdvertiserFeatures(): Promise<void> {
    const res = await postJson("/api/advertiser/enable", { accepted: true });
    if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Could not enable advertiser features. Try again.");
    }
}

export async function fetchOrders(): Promise<AdvertiserRecord[]> {
    const res = await fetch(apiPath("/api/advertiser"), { credentials: "include", cache: "no-store" });
    if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Could not load your advertiser details.");
    }
    return ((await res.json()) as { orders: AdvertiserRecord[] }).orders;
}
export async function saveOrder(kind: OrderKind, details: AdvertiserDetails, term: TermId | null, orderId?: string): Promise<AdvertiserRecord> {
    const res = await postJson("/api/advertiser", { kind, details, term, orderId });
    const data = (await res.json().catch(() => ({}))) as { order?: AdvertiserRecord; error?: string; fields?: Record<string, string> };
    if (res.ok && data.order) return data.order;
    if (data.fields) throw new FieldError(data.error ?? "Check the highlighted fields.", data.fields);
    throw new Error(data.error ?? "Could not save your details. Try again.");
}
export async function submitOrder(kind: OrderKind, orderId: string): Promise<AdvertiserRecord> {
    const res = await postJson("/api/advertiser/submit", { kind, orderId });
    const data = (await res.json().catch(() => ({}))) as { order?: AdvertiserRecord; error?: string };
    if (res.ok && data.order) return data.order;
    throw new Error(data.error ?? "Could not submit for review. Try again.");
}
export async function orderCheckoutUrl(kind: OrderKind, orderId: string): Promise<string> {
    const res = await postJson("/api/advertiser/checkout", { kind, orderId });
    if (res.status === 503) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error === "Payments are not open yet" ? "Online payment is not open yet. Please contact us if you have questions." : data.error ?? "Checkout is unavailable. Please contact us before trying another payment.");
    }
    if (res.status === 409) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "This order is already paid, or its details are not saved yet.");
    }
    if (!res.ok) throw new Error("Could not open the payment page. Try again.");
    return ((await res.json()) as { url: string }).url;
}
export async function confirmOrderPayment(reference: string): Promise<boolean> {
    try { return (await postJson("/api/advertiser/confirm", reference.startsWith("sub_") ? { subscriptionId: reference } : { paymentId: reference })).ok; } catch { return false; }
}
