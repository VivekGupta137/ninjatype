import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import PageFaq from "./PageFaq";
import PracticeGuideAccordion from "./PracticeGuideAccordion";

describe("PageFaq", () => {
    const faqs = [{ question: "What is WPM?", answer: "Words per minute.", guideHref: "/blog/wpm/" }, { question: "Do I need an account?", answer: "No." }];
    test("keeps every question and answer in the server HTML (FAQ schema must match)", () => {
        const html = renderToStaticMarkup(<PageFaq faqs={faqs} title="Test FAQ" />);
        for (const t of ["What is WPM?", "Words per minute.", "Do I need an account?", "No.", "Test FAQ"]) expect(html).toContain(t);
    });
    test("renders the guide link only for entries with guideHref", () => {
        const html = renderToStaticMarkup(<PageFaq faqs={faqs} />);
        expect(html.match(/href="\/blog\/wpm\/"/g)?.length).toBe(1);
        expect(html).toContain("Read the guide: What is WPM?");
    });
});

describe("PracticeGuideAccordion", () => {
    test("renders title, collapsed copy and the faq slot in the HTML", () => {
        const html = renderToStaticMarkup(<PracticeGuideAccordion title="Guide title" faq={<p>FAQ slot</p>}><p>Guide copy</p></PracticeGuideAccordion>);
        for (const t of ["Guide title", "Guide copy", "FAQ slot", "practice-guide-copy"]) expect(html).toContain(t);
    });
});
