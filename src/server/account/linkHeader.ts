/** Signed `X-Ninja-User` header: the Pages function vouches for an account id to the multiplayer worker (secret `ACCOUNT_LINK_SECRET` on both sides). */
export const LINK_HEADER = "X-Ninja-User";
const TTL_MS = 60_000;
const encoder = new TextEncoder();

async function mac(secret: string, payload: string): Promise<string> {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
    return [...sig].map(n => n.toString(16).padStart(2, "0")).join("");
}
const safeEqual = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** Format `<userId>.<issuedAtMs>.<hmac>`; user ids from Better Auth contain no dots. */
export async function signLink(userId: string, secret: string, now = Date.now()): Promise<string> {
    const payload = `${userId}.${now}`;
    return `${payload}.${await mac(secret, payload)}`;
}
/** Returns the account id, or null when the header is missing, malformed, expired or forged. */
export async function verifyLink(header: string | null, secret: string | undefined, now = Date.now()): Promise<string | null> {
    if (!header || !secret) return null;
    const parts = header.split(".");
    if (parts.length !== 3) return null;
    const [userId, issued, signature] = parts;
    const at = Number(issued);
    if (!userId || !Number.isSafeInteger(at) || Math.abs(now - at) > TTL_MS) return null;
    return safeEqual(await mac(secret, `${userId}.${issued}`), signature) ? userId : null;
}
