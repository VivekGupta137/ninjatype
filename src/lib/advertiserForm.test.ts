import { expect, test } from "bun:test";
import { EMPTY_DETAILS, httpsUrl, validateDetails } from "./advertiserForm";
import { TERMS, isDealActive, priceFor, windowEnd } from "./adPlans";

const good = { brand: " Acme ", logoUrl: "https://acme.test/logo.png", websiteUrl: "https://acme.test", landingUrl: "https://acme.test/ninja", description: "Mechanical keyboards.", contactEmail: "ads@acme.test" };

test("httpsUrl accepts only public https links", () => {
    expect(httpsUrl("https://acme.test/x")).toBe("https://acme.test/x");
    for (const bad of ["http://acme.test", "javascript:alert(1)", "https://localhost", "https://u:p@acme.test", "acme.test", ""]) expect(httpsUrl(bad)).toBeNull();
});

test("validateDetails reports every bad field and trims good ones", () => {
    expect(validateDetails(good)).toMatchObject({ errors: {}, clean: { brand: "Acme" } });
    expect(Object.keys(validateDetails(EMPTY_DETAILS).errors).sort()).toEqual(["brand", "contactEmail", "description", "landingUrl", "logoUrl", "websiteUrl"]);
    expect(validateDetails({ ...good, description: "x".repeat(141) }).errors.description).toBeDefined();
});

test("deal pricing follows the campaign window", () => {
    const year = TERMS.find(t => t.id === "year")!;
    const during = new Date("2026-12-01T00:00:00-08:00").getTime();
    const after = new Date("2026-12-10T00:00:00-08:00").getTime();
    expect(isDealActive(during)).toBe(true);
    expect(priceFor(year, during)).toBe(499.75);
    expect(windowEnd(after)).toBeNull();
    expect(priceFor(year, after)).toBe(1999);
});
