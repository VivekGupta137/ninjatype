import type { Client } from "@libsql/client";
import type { Env } from "./env";

export interface Entitlement {
    pro: boolean;
    proUntil: string | null;
    source: "dodo" | "grant" | null;
    /** Pro comes from the free trial (no payment taken yet). */
    trial: boolean;
    /** The subscription charges again at `proUntil`; false once it is cancelled (Pro still runs to `proUntil`). */
    renews: boolean;
    /** The free trial is for a first subscription only: false once the account has had any Pro subscription. */
    trialEligible: boolean;
}

const grantEmails = (env: Env) => (env.PRO_GRANT_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);

/** Statuses `applyDodoEvent` stores for a subscription that is still in its free trial. */
export const TRIAL_STATUSES = ["trialing", "trial_cancelled"] as const;
const ENDING_STATUSES = ["cancelled", "trial_cancelled", "cancelling"];

/** Entitlement is decided here and only here. `PRO_GRANT_EMAILS` grants Pro to listed accounts (testing, staff). */
export async function getEntitlement(client: Client, env: Env, user: { id: string; email: string }, now = Date.now()): Promise<Entitlement> {
    if (grantEmails(env).includes(user.email.toLowerCase())) return { pro: true, proUntil: null, source: "grant", trial: false, renews: false, trialEligible: false };
    const rs = await client.execute({ sql: `select source, status, trial_used, period_end from entitlement where user_id = ?`, args: [user.id] });
    const row = rs.rows[0];
    if (!row) return { pro: false, proUntil: null, source: null, trial: false, renews: false, trialEligible: true };
    const end = row.period_end === null ? 0 : Number(row.period_end);
    const pro = end > now;
    const status = String(row.status);
    return {
        pro,
        proUntil: end ? new Date(end).toISOString() : null,
        source: row.source as Entitlement["source"],
        trial: pro && (TRIAL_STATUSES as readonly string[]).includes(status),
        renews: pro && !ENDING_STATUSES.includes(status),
        trialEligible: Number(row.trial_used) !== 1,
    };
}
