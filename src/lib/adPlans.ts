/** Sponsorship plans and their (discounted) prices. Shared by the /advertise/ page and the account worker (which prices the checkout). */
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

/** The discounted prices are the standing prices (the Black Friday campaign has ended). `deal` on stored orders means "discounted price". */
export const isDealActive = (_now = Date.now()) => true;
/** Price in USD a visitor pays for `term` right now. */
export const priceFor = (t: Term, now = Date.now()) => (isDealActive(now) ? t.price : t.regular);

/** What can be bought. A sponsorship has a length; a blog review is a one-time purchase. */
export type OrderKind = "sponsorship" | "review";
export const isOrderKind = (v: unknown): v is OrderKind => v === "sponsorship" || v === "review";
export const REVIEW = { price: 69.60, regular: 120 };
export const reviewPrice = (now = Date.now()) => (isDealActive(now) ? REVIEW.price : REVIEW.regular);
