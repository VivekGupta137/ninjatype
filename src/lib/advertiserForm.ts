/** Advertiser details: shape and validation, shared by the /advertise/ form and the account worker. */
export interface AdvertiserDetails {
    brand: string;
    logoUrl: string;
    websiteUrl: string;
    landingUrl: string;
    description: string;
    contactEmail: string;
}
export const EMPTY_DETAILS: AdvertiserDetails = { brand: "", logoUrl: "", websiteUrl: "", landingUrl: "", description: "", contactEmail: "" };
export const MAX_DESCRIPTION = 140;
export const MAX_BRAND = 40;
/**
 * Order lifecycle. pending_payment: details saved, not paid · paid / changes_requested: PREVIEW MODE, not live, advertiser can edit ·
 * submitted: sent for admin review (locked) · active: approved and published by hand · rejected: refused (refund by email).
 */
export type AdvertiserStatus = "pending_payment" | "paid" | "changes_requested" | "submitted" | "active" | "rejected";
/** Statuses where the advertiser may still edit the details. */
export const EDITABLE: AdvertiserStatus[] = ["pending_payment", "paid", "changes_requested"];
/** Statuses where the order is paid and not yet live ("preview mode"). */
export const PREVIEW_MODE: AdvertiserStatus[] = ["paid", "changes_requested"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the normalised https URL, or null when it is not a public https address. */
export function httpsUrl(value: string): string | null {
    try {
        const u = new URL(value.trim());
        return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password ? u.href : null;
    } catch { return null; }
}

export type DetailsErrors = Partial<Record<keyof AdvertiserDetails, string>>;

/** Field-level problems (empty object when valid) plus the cleaned details. */
export function validateDetails(input: AdvertiserDetails): { errors: DetailsErrors; clean: AdvertiserDetails } {
    const errors: DetailsErrors = {};
    const brand = input.brand.trim();
    const description = input.description.trim();
    const contactEmail = input.contactEmail.trim();
    const logoUrl = httpsUrl(input.logoUrl);
    const websiteUrl = httpsUrl(input.websiteUrl);
    const landingUrl = httpsUrl(input.landingUrl);
    if (brand.length < 2 || brand.length > MAX_BRAND) errors.brand = `Enter your brand name (2 to ${MAX_BRAND} characters).`;
    if (!logoUrl) errors.logoUrl = "Enter a full https:// link to your logo image.";
    if (!websiteUrl) errors.websiteUrl = "Enter your official website, starting with https://.";
    if (!landingUrl) errors.landingUrl = "Enter the page visitors should land on, starting with https://.";
    if (description.length < 10 || description.length > MAX_DESCRIPTION) errors.description = `Describe your brand in 10 to ${MAX_DESCRIPTION} characters.`;
    if (!EMAIL.test(contactEmail)) errors.contactEmail = "Enter an email we can reach you on.";
    return { errors, clean: { brand, logoUrl: logoUrl ?? input.logoUrl.trim(), websiteUrl: websiteUrl ?? input.websiteUrl.trim(), landingUrl: landingUrl ?? input.landingUrl.trim(), description, contactEmail } };
}
