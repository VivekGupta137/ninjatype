import { createClient } from "@libsql/client/web";
import { createAuth, isAllowedOrigin } from "./auth";
import { emailConfigured } from "./email";
import type { Env } from "./env";

/** Better Auth session cookie (`better-auth.session_token`, `__Secure-` prefixed over HTTPS). */
const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=/;
export const hasSessionCookie = (request: Request) => SESSION_COOKIE.test(request.headers.get("cookie") ?? "");

export interface SessionUser { id: string; name: string; email: string; emailVerified: boolean }

/** A signed-in user counts as verified when verification is switched off (no `sendEmail`), otherwise nobody could pass the gate. */
export const isVerified = (env: Pick<Env, "RESEND_API_KEY">, user: { emailVerified?: boolean | null }) =>
    !emailConfigured(env) || !!user.emailVerified;

export const toSessionUser = (env: Pick<Env, "RESEND_API_KEY">, user: { id: string; name: string; email: string; emailVerified?: boolean | null }): SessionUser =>
    ({ id: user.id, name: user.name, email: user.email, emailVerified: isVerified(env, user) });

/** Current user for a request, or null. Signed-out requests never touch the database. */
export async function currentUser(request: Request, env: Env): Promise<SessionUser | null> {
    if (!hasSessionCookie(request)) return null;
    const client = createClient({ url: env.TURSO_DATABASE_URL.replace(/^libsql:/, "https:"), authToken: env.TURSO_AUTH_TOKEN });
    try {
        const session = await createAuth(env, client).api.getSession({ headers: request.headers });
        return session ? toSessionUser(env, session.user) : null;
    } finally { client.close(); }
}
export { isAllowedOrigin };

/** Per-surface kill switches. Anything but the string "false" means the gate is on. */
export const gateOn = (value: string | undefined) => value !== "false";
