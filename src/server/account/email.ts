import type { Env } from "./env";

/** One transactional account email. `text` is the plain-text alternative for clients that block HTML. */
export interface AuthEmail { to: string; subject: string; html: string; text: string; idempotencyKey?: string }
export type SendEmail = (email: AuthEmail) => Promise<void>;

const RESEND = "https://api.resend.com/emails";
export const DEFAULT_FROM = "NinjaType <account@ninjatype.com>";

/** Verification and reset emails are on only when Resend is configured. */
export const emailConfigured = (env: Pick<Env, "RESEND_API_KEY">) => !!env.RESEND_API_KEY;

/** Sends through the Resend REST API (no SDK: Workers only need fetch). Retries once on network/5xx/429; the idempotency key prevents double sends. */
export function resendSender(env: Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM">, fetcher: typeof fetch = fetch): SendEmail {
    return async ({ to, subject, html, text, idempotencyKey }) => {
        const key = idempotencyKey ?? crypto.randomUUID();
        const body = JSON.stringify({ from: env.EMAIL_FROM || DEFAULT_FROM, to: [to], subject, html, text });
        let error = "";
        for (let attempt = 0; attempt < 2; attempt++) {
            const res = await fetcher(RESEND, { method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key }, body })
                .catch(e => ({ ok: false, status: 0, text: async () => String(e) }) as Pick<Response, "ok" | "status" | "text">);
            if (res.ok) return;
            error = `${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
            if (res.status >= 400 && res.status < 500 && res.status !== 429) break; // a validation error will not fix itself
        }
        throw new Error(`Resend send failed (${error})`);
    };
}

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Inline-styled, single-button layout: email clients ignore stylesheets and site CSS variables. */
function layout(heading: string, intro: string, button: string, url: string, footer: string): string {
    const u = escape(url);
    return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:8px;padding:28px">
<tr><td style="font-family:ui-monospace,Menlo,monospace;font-weight:700;font-size:18px;padding-bottom:16px">NinjaType</td></tr>
<tr><td style="font-size:20px;font-weight:600;padding-bottom:12px">${escape(heading)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding-bottom:20px">${escape(intro)}</td></tr>
<tr><td style="padding-bottom:20px"><a href="${u}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:600">${escape(button)}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#52525b;padding-bottom:12px">Or paste this link into your browser:<br><a href="${u}" style="color:#52525b;word-break:break-all">${u}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#52525b">${escape(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function verificationEmail(to: string, name: string, url: string): AuthEmail {
    const intro = `Hi ${name || "there"}, confirm this email address to finish creating your NinjaType account.`;
    const footer = "The link expires in 24 hours. If you did not sign up, ignore this email and no account will be activated.";
    return { to, subject: "Confirm your NinjaType email", html: layout("Confirm your email", intro, "Confirm email", url, footer), text: `${intro}\n\n${url}\n\n${footer}` };
}

export function resetPasswordEmail(to: string, name: string, url: string): AuthEmail {
    const intro = `Hi ${name || "there"}, someone asked to reset the password for this NinjaType account.`;
    const footer = "The link expires in 1 hour and works once. If you did not ask for this, ignore this email; your password stays the same.";
    return { to, subject: "Reset your NinjaType password", html: layout("Reset your password", intro, "Choose a new password", url, footer), text: `${intro}\n\n${url}\n\n${footer}` };
}
