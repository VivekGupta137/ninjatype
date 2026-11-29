import type { Client } from "@libsql/client";
import { adPriceInCents, isDealActive, isOrderKind, isTermId, priceFor, REVIEW, reviewPrice, termById, type OrderKind, type TermId } from "../../lib/adPlans";
import { EDITABLE, PREVIEW_MODE, validateDetails, type AdvertiserDetails, type AdvertiserStatus } from "../../lib/advertiserForm";
import { dodo } from "./dodo";
import type { Env } from "./env";

export interface AdvertiserRecord extends AdvertiserDetails {
    kind: OrderKind;
    term: TermId | null;
    priceUsd: number;
    deal: boolean;
    status: AdvertiserStatus;
    reviewNote: string | null;
    checkoutLocked: boolean;
    paidAt: string | null;
    billingStatus: string | null;
    billingPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
}

const sponsorshipProducts = { month: "DODO_PRODUCT_AD_MONTH", quarter: "DODO_PRODUCT_AD_QUARTER", year: "DODO_PRODUCT_AD_YEAR" } as const;
const productKey = (kind: OrderKind, term: TermId | null) => kind === "review" ? "DODO_PRODUCT_REVIEW" : sponsorshipProducts[term ?? "month"];
export const adBillingConfigured = (env: Env, kind: OrderKind) =>
    env.ADVERTISER_CHECKOUT_ENABLED === "true" && !!env.DODO_PAYMENTS_API_KEY && !!env.DODO_PAYMENTS_WEBHOOK_KEY && (kind === "review" ? !!env[productKey("review", null)] : (["month", "quarter", "year"] as TermId[]).every(t => env[productKey("sponsorship", t)]));

function toRecord(row: Record<string, unknown>): AdvertiserRecord {
    return {
        kind: row.kind as OrderKind, brand: String(row.brand), logoUrl: String(row.logo_url), websiteUrl: String(row.website_url), landingUrl: String(row.landing_url),
        description: String(row.description), contactEmail: String(row.contact_email),
        term: (row.term as TermId | null) ?? null, priceUsd: Number(row.price_usd), deal: Number(row.deal) === 1,
        status: row.status as AdvertiserStatus, reviewNote: (row.review_note as string | null) ?? null, checkoutLocked: !!row.checkout_token, paidAt: row.paid_at ? new Date(Number(row.paid_at)).toISOString() : null,
        billingStatus: (row.billing_status as string | null) ?? null,
        billingPeriodEnd: row.billing_period_end ? new Date(Number(row.billing_period_end)).toISOString() : null,
        cancelAtPeriodEnd: Number(row.cancel_at_period_end) === 1,
    };
}

export async function getOrders(client: Client, userId: string): Promise<AdvertiserRecord[]> {
    const rs = await client.execute({ sql: `select * from ad_order where user_id = ? order by created_at, kind`, args: [userId] });
    return rs.rows.map(r => toRecord(r as unknown as Record<string, unknown>));
}
const getOrder = async (client: Client, userId: string, kind: OrderKind) => (await getOrders(client, userId)).find(o => o.kind === kind) ?? null;

type Fail = { ok: false; status: number; error: string; fields?: Record<string, string> };

/**
 * Creates or updates an order's details. Before payment the plan and price follow the request; after payment (preview mode)
 * only the details change. Submitted, active and rejected orders are locked.
 */
export async function saveOrder(client: Client, userId: string, body: { kind?: unknown; details?: Partial<AdvertiserDetails>; term?: unknown }, now = Date.now()): Promise<{ ok: true; order: AdvertiserRecord } | Fail> {
    if (!isOrderKind(body.kind)) return { ok: false, status: 400, error: "Unknown order type." };
    const kind = body.kind;
    const existing = await getOrder(client, userId, kind);
    if (existing && !EDITABLE.includes(existing.status)) return { ok: false, status: 409, error: "This order is locked. Email us to change it." };
    const term = kind === "review" ? null : body.term;
    if (kind === "sponsorship" && !isTermId(term)) return { ok: false, status: 400, error: "Pick a plan length." };
    const details = body.details && typeof body.details === "object" ? body.details : {};
    const fields = ["brand", "logoUrl", "websiteUrl", "landingUrl", "description", "contactEmail"] as const;
    if (fields.some(key => typeof details[key] !== "string" || details[key]!.length > 2048)) return { ok: false, status: 400, error: "Enter valid details for each field." };
    const { errors, clean } = validateDetails(details as AdvertiserDetails);
    if (Object.keys(errors).length) return { ok: false, status: 400, error: "Check the highlighted fields.", fields: errors as Record<string, string> };
    const paid = !!existing && existing.status !== "pending_payment";
    const deal = paid ? existing!.deal : isDealActive(now);
    const price = paid ? existing!.priceUsd : kind === "review" ? reviewPrice(now) : priceFor(termById(term as TermId), now);
    const savedTerm = paid ? existing!.term : (term as TermId | null);
    const saved = await client.execute({
        sql: `insert into ad_order (user_id, kind, brand, logo_url, website_url, landing_url, description, contact_email, term, price_usd, deal, status, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?)
              on conflict (user_id, kind) do update set brand = excluded.brand, logo_url = excluded.logo_url, website_url = excluded.website_url, landing_url = excluded.landing_url, description = excluded.description, contact_email = excluded.contact_email, term = case when ad_order.status = 'pending_payment' then excluded.term else ad_order.term end, price_usd = case when ad_order.status = 'pending_payment' then excluded.price_usd else ad_order.price_usd end, deal = case when ad_order.status = 'pending_payment' then excluded.deal else ad_order.deal end, updated_at = excluded.updated_at where ad_order.status in ('pending_payment', 'paid', 'changes_requested') and (ad_order.status != 'pending_payment' or ad_order.checkout_token is null)`,
        args: [userId, kind, clean.brand, clean.logoUrl, clean.websiteUrl, clean.landingUrl, clean.description, clean.contactEmail, savedTerm, price, deal ? 1 : 0, now, now],
    });
    if (!saved.rowsAffected) return { ok: false, status: 409, error: "This order is locked. Contact us if you need to change it." };
    return { ok: true, order: (await getOrder(client, userId, kind))! };
}

/** Preview mode → submitted: the advertiser sends the order for admin review. Details are locked until the admin responds. */
export async function submitOrder(client: Client, userId: string, kind: unknown, now = Date.now()): Promise<{ ok: true; order: AdvertiserRecord } | Fail> {
    if (!isOrderKind(kind)) return { ok: false, status: 400, error: "Unknown order type." };
    const rs = await client.execute({ sql: `update ad_order set status = 'submitted', submitted_at = ?, updated_at = ? where user_id = ? and kind = ? and status in ('paid', 'changes_requested')`, args: [now, now, userId, kind] });
    if (rs.rowsAffected === 0) return { ok: false, status: 409, error: "Only a paid order that is in preview can be submitted." };
    return { ok: true, order: (await getOrder(client, userId, kind))! };
}

type ProductPrice = { type?: string; currency?: string; price?: number; purchasing_power_parity?: boolean; pay_what_you_want?: boolean; trial_period_days?: number; payment_frequency_interval?: string; payment_frequency_count?: number; subscription_period_interval?: string; subscription_period_count?: number };

async function verifyCheckoutProduct(env: Env, id: string, order: AdvertiserRecord) {
    const product = await dodo(env, `/products/${encodeURIComponent(id)}`) as { product_id?: string; is_recurring?: boolean; price?: ProductPrice; pricing_mode?: string | null };
    const p = product.price;
    const recurring = order.kind === "sponsorship";
    const term = order.term && termById(order.term);
    if (product.product_id !== id || product.is_recurring !== recurring || product.pricing_mode || !p || p.currency !== "USD" || p.purchasing_power_parity || p.pay_what_you_want
        || (recurring ? p.type !== "recurring_price" || !term || p.payment_frequency_interval !== term.interval || p.payment_frequency_count !== term.count
            || (p.trial_period_days ?? 0) !== 0 || p.subscription_period_interval !== "Year" || p.subscription_period_count !== 20 : p.type !== "one_time_price")) {
        throw new Error("The Dodo product does not match the advertised billing schedule or pricing type.");
    }

    // Dodo calculates the exact minor-unit amount after product-level discounts.
    // Compare pre-tax amounts, including the recurring amount, before opening checkout.
    type Breakup = { subtotal: number; discount: number };
    const preview = await dodo(env, "/checkouts/preview", {
        product_cart: [{ product_id: id, quantity: 1 }], billing_currency: "USD",
    }) as { currency?: string; current_breakup?: Breakup; recurring_breakup?: Breakup | null };
    const matches = (breakup?: Breakup | null) => !!breakup && Number.isSafeInteger(breakup.subtotal)
        && Number.isSafeInteger(breakup.discount) && breakup.discount >= 0 && breakup.subtotal - breakup.discount === adPriceInCents(order.priceUsd);
    if (preview.currency !== "USD" || !matches(preview.current_breakup) || (recurring ? !matches(preview.recurring_breakup) : preview.recurring_breakup != null)) {
        throw new Error("The Dodo checkout price does not match the price shown on NinjaType.");
    }
}

export class StaleAdvertiserPriceError extends Error {
    constructor() { super("Your saved price is out of date. Go back to Edit details, save, and review the updated price before paying."); }
}

/** Dodo checkout uses the saved product: recurring for sponsorship, one-time for a review. */
export async function createAdCheckout(env: Env, client: Client, user: { id: string; email: string; name?: string | null }, kind: OrderKind, returnUrl: string): Promise<string | null> {
    const order = await getOrder(client, user.id, kind);
    if (!order || order.status !== "pending_payment") return null;
    // Do not sell a subscription until the database can record its billing events.
    if (kind === "sponsorship") await client.execute("select provider_subscription_id from ad_order limit 0");
    const productId = env[productKey(kind, order.term)];
    if (!productId) throw new Error("The product for this price is not configured.");
    if (!order.checkoutLocked) {
        const pricing = order.term ? termById(order.term) : REVIEW;
        const expectedPrice = order.deal ? pricing.price : pricing.regular;
        if (adPriceInCents(order.priceUsd) !== adPriceInCents(expectedPrice)) throw new StaleAdvertiserPriceError();
        await verifyCheckoutProduct(env, productId, order);
    }
    // Lock the exact order atomically before creating checkout; reuse the same URL on retries.
    const token = crypto.randomUUID();
    const locked = await client.execute({ sql: `update ad_order set checkout_token = ? where user_id = ? and kind = ? and status = 'pending_payment' and checkout_token is null and price_usd = ? and deal = ? and term is ?`, args: [token, user.id, kind, order.priceUsd, order.deal ? 1 : 0, order.term] });
    if (!locked.rowsAffected) {
        const rs = await client.execute({ sql: `select checkout_url from ad_order where user_id = ? and kind = ? and status = 'pending_payment'`, args: [user.id, kind] });
        if (typeof rs.rows[0]?.checkout_url === "string") return rs.rows[0].checkout_url;
        throw new Error("Checkout is being prepared or needs manual assistance. Contact us before paying again.");
    }
    const session = await dodo(env, "/checkouts", {
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { email: user.email, name: order.brand || user.name || user.email },
        billing_currency: "USD",
        feature_flags: { allow_discount_code: false, allow_currency_selection: false },
        return_url: returnUrl,
        metadata: { user_id: user.id, kind: "advertiser", order_kind: kind, checkout_token: token },
    });
    if (typeof session.checkout_url !== "string") throw new Error("Dodo returned no checkout_url");
    await client.execute({ sql: `update ad_order set checkout_url = ? where user_id = ? and kind = ? and checkout_token = ?`, args: [session.checkout_url, user.id, kind, token] });
    return session.checkout_url;
}

/** Marks the order paid and opens preview mode. Idempotent: only a pending order moves, so the webhook and the return-page confirm can both call it. */
export async function markOrderPaid(client: Client, userId: string, kind: unknown, paymentId: string, token: unknown, now = Date.now()): Promise<"applied" | "ignored"> {
    if (kind !== "review" || typeof token !== "string" || !token) return "ignored";
    const rs = await client.execute({ sql: `update ad_order set status = 'paid', payment_id = ?, paid_at = ?, updated_at = ? where user_id = ? and kind = ? and status = 'pending_payment' and checkout_token = ?`, args: [paymentId, now, now, userId, kind, token] });
    return rs.rowsAffected > 0 ? "applied" : "ignored";
}

type PaymentMeta = { user_id?: string; kind?: string; order_kind?: string; checkout_token?: string } | null | undefined;
/** Handles a Dodo `payment.succeeded` event for an advertiser order. */
export async function applyAdPaymentEvent(client: Client, event: { type?: string; data?: { payment_id?: string; metadata?: PaymentMeta } }): Promise<"applied" | "ignored"> {
    const d = event.data;
    if (event.type !== "payment.succeeded" || d?.metadata?.kind !== "advertiser" || !d.metadata.user_id || !d.payment_id) return "ignored";
    return markOrderPaid(client, d.metadata.user_id, d.metadata.order_kind, d.payment_id, d.metadata.checkout_token);
}

/** On return from checkout: asks Dodo for the payment and applies it, only when it succeeded and belongs to this user's order. */
export async function confirmAdPayment(client: Client, env: Env, userId: string, paymentId: string): Promise<"applied" | "ignored"> {
    const pay = await dodo(env, `/payments/${encodeURIComponent(paymentId)}`) as { status?: string; metadata?: PaymentMeta };
    if (pay.status !== "succeeded" || pay.metadata?.user_id !== userId || pay.metadata?.kind !== "advertiser") return "ignored";
    return markOrderPaid(client, userId, pay.metadata.order_kind, paymentId, pay.metadata.checkout_token);
}

const subscriptionEvents: Record<string, string> = {
    "subscription.active": "active", "subscription.renewed": "active", "subscription.updated": "", "subscription.plan_changed": "",
    "subscription.cancelled": "cancelled", "subscription.expired": "expired", "subscription.failed": "failed", "subscription.on_hold": "on_hold",
};

type AdSubscription = {
    subscription_id?: string; metadata?: PaymentMeta; status?: string; next_billing_date?: string;
    cancel_at_next_billing_date?: boolean; currency?: string; recurring_pre_tax_amount?: number;
    trial_period_days?: number; payment_frequency_count?: number; payment_frequency_interval?: string;
};

type AdSubscriptionEvent = { type?: string; timestamp?: string; data?: AdSubscription };

/** null means not an advertiser subscription; never route an advertiser subscription to Pro. */
export async function applyAdSubscriptionEvent(client: Client, event: AdSubscriptionEvent): Promise<"applied" | "ignored" | null> {
    if (!event.type?.startsWith("subscription.")) return null;
    const subscription = event.data;
    const explicit = subscription?.metadata?.kind === "advertiser";
    const id = subscription?.subscription_id;
    // New and renewal events normally carry metadata. Only look up legacy/missing metadata once the subscription is linked.
    if (!id || !/^sub_\w+$/.test(id)) return explicit ? "ignored" : null;
    const linked = explicit ? null : await findLinkedSponsorship(client, id);
    if (!explicit && !linked) return null;
    if (!subscription || !Object.hasOwn(subscriptionEvents, event.type)) return "ignored";
    const status = subscriptionEvents[event.type] || subscription.status;
    const at = Date.parse(event.timestamp ?? "");
    if (!status || !Number.isFinite(at) || !["active", "cancelled", "expired", "failed", "on_hold", "pending"].includes(status)) return "ignored";
    return updateAdSubscription(client, subscription, id, status, at, linked);
}

async function findLinkedSponsorship(client: Client, id: string): Promise<string | null> {
    try {
        const { rows } = await client.execute({ sql: `select user_id from ad_order where provider_subscription_id = ?`, args: [id] });
        return typeof rows[0]?.user_id === "string" ? rows[0].user_id : null;
    } catch (e) {
        // Deployments without advertiser migrations must still process Pro webhooks.
        if (e instanceof Error && /no such (?:table: (?:main\.)?ad_order|column: provider_subscription_id)\b/i.test(e.message)) return null;
        throw e;
    }
}

async function updateAdSubscription(client: Client, sub: AdSubscription, id: string, status: string, at: number, linked: string | null) {
    const meta = sub.metadata;
    const userId = linked ?? (meta?.kind === "advertiser" && meta.order_kind === "sponsorship" ? meta.user_id : null);
    if (!userId) return "ignored" as const;
    const end = Date.parse(sub.next_billing_date ?? "");
    const order = await getOrder(client, userId, "sponsorship");
    if (!order?.term) return "ignored" as const;
    const term = termById(order.term);
    // Only an active subscription with the exact agreed billing terms can unlock editorial review.
    const paid = status === "active" && Number.isFinite(end) && end > at && sub.currency === "USD"
        && sub.recurring_pre_tax_amount === adPriceInCents(order.priceUsd) && sub.trial_period_days === 0
        && sub.payment_frequency_interval === term.interval && sub.payment_frequency_count === term.count;
    const now = Date.now();
    const result = await client.execute({
        sql: `update ad_order set provider_subscription_id = ?, billing_status = ?, billing_period_end = coalesce(?, billing_period_end), billing_event_at = ?,
              cancel_at_period_end = coalesce(?, cancel_at_period_end), updated_at = ?,
              status = case when ? and status = 'pending_payment' then 'paid' else status end,
              paid_at = case when ? and status = 'pending_payment' then ? else paid_at end
              where user_id = ? and kind = 'sponsorship' and (billing_event_at is null or billing_event_at <= ?)
              and price_usd = ? and term = ?
              and (provider_subscription_id = ? or (provider_subscription_id is null and checkout_token = ? and checkout_token is not null))`,
        args: [id, status === "active" && !paid ? "terms_mismatch" : status, Number.isFinite(end) ? end : null, at, typeof sub.cancel_at_next_billing_date === "boolean" ? Number(sub.cancel_at_next_billing_date) : null, now, Number(paid), Number(paid), now, userId, at, order.priceUsd, order.term, id, meta?.checkout_token ?? null],
    });
    return result.rowsAffected ? "applied" as const : "ignored" as const;
}

export async function confirmAdSubscription(client: Client, env: Env, userId: string, id: string): Promise<"applied" | "ignored"> {
    const sub = await dodo(env, `/subscriptions/${encodeURIComponent(id)}`) as AdSubscription;
    if (sub.subscription_id !== id || sub.status !== "active" || sub.metadata?.user_id !== userId || sub.metadata?.kind !== "advertiser") return "ignored";
    return updateAdSubscription(client, sub, id, "active", Date.now(), null);
}

export async function hasAdvertiserAccess(client: Client, userId: string): Promise<boolean> {
    const result = await client.execute({ sql: `select 1 from advertiser_access where user_id = ?`, args: [userId] });
    return result.rows.length > 0;
}

export async function enableAdvertiserAccess(client: Client, userId: string, now = Date.now()): Promise<void> {
    await client.execute({ sql: `insert into advertiser_access (user_id, accepted_at) values (?, ?) on conflict (user_id) do nothing`, args: [userId, now] });
}

/** Summary for `/api/me`, including advertisers who haven't created any orders. */
export async function advertiserSummary(client: Client, userId: string): Promise<{ brand: string; orders: Partial<Record<OrderKind, AdvertiserStatus>> } | null> {
    if (!await hasAdvertiserAccess(client, userId)) return null;
    const orders = await getOrders(client, userId);
    return { brand: orders[0]?.brand ?? "", orders: Object.fromEntries(orders.map(o => [o.kind, o.status])) };
}
export { PREVIEW_MODE };
