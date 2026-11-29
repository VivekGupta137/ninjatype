/** Sponsorship plans and the Black Friday deal windows. Shared by the /advertise/ page and the account worker (which prices the checkout). */
export type TermId = "month" | "quarter" | "year";
/** Calendar billing cadence and USD prices shared by the UI and Dodo checkout verification. */
export interface Term { id: TermId; label: string; months: number; interval: "Month" | "Year"; count: number; cadence: string; price: number; regular: number; blurb: string }

export const TERMS: Term[] = [
    { id: "month", label: "Monthly", months: 1, interval: "Month", count: 1, cadence: "every month", price: 99.50, regular: 199, blurb: "Start with monthly billing" },
    { id: "quarter", label: "3 months", months: 3, interval: "Month", count: 3, cadence: "every 3 months", price: 199.47, regular: 599, blurb: "Quarterly billing" },
    { id: "year", label: "1 year", months: 12, interval: "Year", count: 1, cadence: "every year", price: 499.75, regular: 1999, blurb: "Best value" },
];

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
export const formatAdPrice = (price: number) => usd.format(price);
export const adPriceInCents = (price: number) => Math.round(price * 100);
export const isTermId = (v: unknown): v is TermId => TERMS.some(t => t.id === v);
export const termById = (id: TermId): Term => TERMS.find(t => t.id === id)!;

/** The campaign runs 2 weeks (to Dec 8, 2026 end of day PT) as back-to-back 3-day deal windows; the deal "resets" at each window end. */
const DAY_MS = 86_400_000;
const FIRST_WINDOW_END = new Date("2026-11-29T00:00:00-08:00").getTime();
const CAMPAIGN_END = new Date("2026-12-09T00:00:00-08:00").getTime();
const WINDOW_DAYS = 3;
export const FIRST_WINDOW_LAST_MS = FIRST_WINDOW_END - 1;

/** End (exclusive) of the 3-day window containing `now`, or null once the campaign is over. */
export function windowEnd(now: number): number | null {
    if (now >= CAMPAIGN_END) return null;
    const k = Math.max(0, Math.ceil((now - FIRST_WINDOW_END + 1) / (WINDOW_DAYS * DAY_MS)));
    return Math.min(FIRST_WINDOW_END + k * WINDOW_DAYS * DAY_MS, CAMPAIGN_END);
}
export const isDealActive = (now = Date.now()) => windowEnd(now) !== null;
/** Price in USD a visitor pays for `term` right now. */
export const priceFor = (t: Term, now = Date.now()) => (isDealActive(now) ? t.price : t.regular);

/** What can be bought. A sponsorship has a length; a blog review is a one-time purchase. */
export type OrderKind = "sponsorship" | "review";
export const isOrderKind = (v: unknown): v is OrderKind => v === "sponsorship" || v === "review";
export const REVIEW = { price: 69.60, regular: 120 };
export const reviewPrice = (now = Date.now()) => (isDealActive(now) ? REVIEW.price : REVIEW.regular);
