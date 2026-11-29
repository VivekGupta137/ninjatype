import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AdvertiserOrderCard } from "./AdvertiserOrders";
import type { AdvertiserRecord } from "@/lib/accountApi";

const order: AdvertiserRecord = {
    kind: "sponsorship", term: "month", brand: "Sample Keyboards", logoUrl: "https://example.test/logo.svg",
    websiteUrl: "https://example.test/", landingUrl: "https://example.test/typing/", description: "Keyboards for practice.",
    contactEmail: "team@example.test", priceUsd: 99.50, deal: true, status: "submitted", reviewNote: null,
    checkoutLocked: true, paidAt: null, billingStatus: null, billingPeriodEnd: null, cancelAtPeriodEnd: false,
};

test("submitted advertiser details are visible but locked", () => {
    const html = renderToStaticMarkup(<AdvertiserOrderCard order={order} />);
    for (const value of [order.brand, order.logoUrl, order.websiteUrl, order.landingUrl, order.description, order.contactEmail]) {
        expect(html).toContain(`<dd>${value}</dd>`);
    }
    expect(html).toContain("Submitted for review");
    expect(html).toContain('href="/advertise/?manage=sponsorship"');
    expect(html).not.toContain("Update details");
});

test("orders open the editor only when their details can change", () => {
    for (const status of ["paid", "changes_requested", "pending_payment"] as const) {
        const html = renderToStaticMarkup(<AdvertiserOrderCard order={{ ...order, kind: "review", status, checkoutLocked: status !== "pending_payment", reviewNote: "Please update the logo." }} />);
        expect(html).toContain("Product or working sample URL");
        expect(html).toContain('href="/advertise/?manage=review&amp;edit=1"');
        if (status === "changes_requested") expect(html).toContain("Please update the logo.");
    }
    const locked = renderToStaticMarkup(<AdvertiserOrderCard order={{ ...order, status: "pending_payment" }} />);
    expect(locked).not.toContain("Update details");
});
