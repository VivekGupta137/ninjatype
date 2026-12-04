import type { Env as AccountEnv } from "../../../src/server/account/env";
import { currentUser, gateOn } from "../../../src/server/account/session";
import { LINK_HEADER, signLink } from "../../../src/server/account/linkHeader";

type Env = AccountEnv & { MULTIPLAYER: Fetcher };

const GATED = /^\/api\/multiplayer\/(?:rooms|socket|directory)\/?$/;
const reply = (status: number, code: string, message: string) =>
    Response.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Pages-owned domains cannot use custom-zone Worker routes, so forward multiplayer traffic over the service binding.
 * Rooms, sockets and the public room list need a verified account (kill switch: MULTIPLAYER_REQUIRE_ACCOUNT=false).
 * `/config` stays public and reports `requiresAccount`.
 */
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
    const required = gateOn(env.MULTIPLAYER_REQUIRE_ACCOUNT);
    try {
        const url = new URL(request.url);
        const headers = new Headers(request.headers);
        headers.delete(LINK_HEADER); // never trust a client-supplied value
        if (required && GATED.test(url.pathname)) {
            let user;
            try { user = await currentUser(request, env); }
            catch { return reply(503, "unavailable", "Accounts are temporarily unavailable. Quick race still works."); }
            if (!user) return reply(401, "account_required", "Sign in with a free account to use racing rooms.");
            if (!user.emailVerified) return reply(403, "email_unverified", "Verify your email to use racing rooms.");
            if (env.ACCOUNT_LINK_SECRET) headers.set(LINK_HEADER, await signLink(user.id, env.ACCOUNT_LINK_SECRET));
        }
        const response = await env.MULTIPLAYER.fetch(new Request(request, { headers }));
        if (url.pathname.replace(/\/$/, "") === "/api/multiplayer/config" && response.ok) {
            const config = await response.json() as Record<string, unknown>;
            return Response.json({ ...config, requiresAccount: required }, { headers: { "Cache-Control": "no-store" } });
        }
        return response;
    } catch {
        return Response.json({ code: "unavailable", message: "Multiplayer is temporarily unavailable. You can keep practicing." },
            { status: 503, headers: { "Cache-Control": "no-store" } });
    }
};
