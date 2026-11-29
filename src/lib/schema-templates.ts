import { version } from "../../package.json";

import type {
    WebSite,
    Organization,
    WebPage,
    FAQPage,
    WebApplication,
} from "schema-dts";

/**
 * Organization schema for NinjaType
 * Represents the organization/brand behind the website
 */
export const getOrganizationSchema = (): Organization => ({
    "@type": "Organization",
    "@id": "https://www.ninjatype.com/#organization",
    name: "NinjaType",
    alternateName: "Ninja Type",
    url: "https://www.ninjatype.com/",
    logo: "https://www.ninjatype.com/favicon/favicon-192x192.png",
    sameAs: ["https://twitter.com/realninjatype"],
    description:
        "Minimalist typing practice platform to improve typing speed and accuracy",
});

/**
 * Website schema for NinjaType
 * Represents the website itself
 */
export const getWebsiteSchema = (inLanguage = "en-US"): WebSite => ({
    "@type": "WebSite",
    "@id": "https://www.ninjatype.com/#website",
    url: "https://www.ninjatype.com/",
    name: "NinjaType",
    alternateName: "Ninja Type",
    description:
        "Improve your typing speed and accuracy with NinjaType. A minimalist, distraction-free typing interface with real-time WPM tracking, performance analytics, and customizable themes.",
    publisher: { "@id": "https://www.ninjatype.com/#organization" },
    inLanguage,
});

/**
 * Web Application schema for NinjaType
 * Represents the typing practice application
 */
export const getWebApplicationSchema = (props: { url?: string; name?: string; description?: string; features?: string[] } = {}): WebApplication => ({
    "@type": "WebApplication",
    "@id": `${props.url || "https://www.ninjatype.com/"}#webapp`,
    name: props.name || "NinjaType - Typing Practice",
    url: props.url || "https://www.ninjatype.com/",
    description: props.description || "Free online typing tests and practice with WPM and accuracy tracking.",
    softwareVersion: version,
    publisher: { "@id": "https://www.ninjatype.com/#organization" },
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web Browser",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
    },
    featureList: props.features || [
        "Real-time WPM (Words Per Minute) tracking",
        "Typing accuracy measurement",
        "Performance analytics and history",
        "Customizable themes",
        "Touch typing practice",
        "Learn mode for specific key practice",
        "Distraction-free minimalist interface",
        "No registration required",
    ],
    screenshot: "https://www.ninjatype.com/images/og-image.png",
});

/**
 * Web Application schema for Hacker Typer
 * Hollywood cyber terminal simulator
 */
export const getHackerTyperAppSchema = (): WebApplication => ({
    "@type": "WebApplication",
    "@id": "https://www.ninjatype.com/hacker-typer/#webapp",
    name: "NinjaType Hacker Typer — Fake Hacking Simulator",
    url: "https://www.ninjatype.com/hacker-typer/",
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Web Browser",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
    },
    featureList: [
        "Browser-based fake hacking screen for fictional scenes and pranks",
        "Code display advanced by keyboard interaction",
        "Interactive simulated network topology map",
        "Simulated process monitor and memory display",
        "Assembly-style disassembly and register view",
        "Simulated payload injector with configurable Access Granted modal",
        "CRT phosphor themes: Hacker Green, Amber, Cyan, and AMOLED",
        "100% free and client-side safe for videos, movies, and pranks",
    ],
    screenshot: "https://www.ninjatype.com/images/og-image.png",
});

/**
 * WebPage schema template
 * Use this for individual pages
 */
export const getWebPageSchema = (props: {
    url: string;
    name: string;
    description: string;
    datePublished?: string;
    dateModified?: string;
    /** BCP-47 language of the page. Defaults to en-US. */
    inLanguage?: string;
}): WebPage => ({
    "@type": "WebPage",
    "@id": `${props.url}#webpage`,
    url: props.url,
    name: props.name,
    description: props.description,
    isPartOf: { "@id": "https://www.ninjatype.com/#website" },
    about: { "@id": "https://www.ninjatype.com/#organization" },
    inLanguage: props.inLanguage ?? "en-US",
    ...(props.datePublished && { datePublished: props.datePublished }),
    ...(props.dateModified && { dateModified: props.dateModified }),
});

/**
 * FAQ Page schema template
 * Use this for pages with FAQ sections
 */
export const getFAQPageSchema = (
    faqs: Array<{ question: string; answer: string }>,
): FAQPage => ({
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
        },
    })),
});

/**
 * Create a complete JSON-LD schema graph
 * Use this to combine multiple schemas on a page
 */
export const createSchemaGraph = (
    ...schemas: Array<
        Organization | WebSite | WebApplication | WebPage | FAQPage
    >
) => ({
    "@context": "https://schema.org",
    "@graph": schemas,
});
