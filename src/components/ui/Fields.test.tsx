import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FileKey, PasswordField, SelectField } from "./Fields";
import { CardHeading, KeyProgress, LoadingRow } from "./Feedback";
import PassageAccordion from "./PassageAccordion";
import { FaqList } from "./Faq";

describe("kit fields", () => {
    test("PasswordField renders a password input with a reveal key", () => {
        const html = renderToStaticMarkup(<PasswordField value="" onChange={() => {}} description="Use 10+ characters." />);
        expect(html).toContain('type="password"');
        expect(html).toContain('aria-label="Show password"');
        expect(html).toContain("Use 10+ characters.");
    });
    test("SelectField shows its label and the selected option", () => {
        const html = renderToStaticMarkup(<SelectField label="Format" value="html" onChange={() => {}} options={[["text", "Plain text"], ["html", "HTML"]]} />);
        expect(html).toContain("Format");
        expect(html).toContain("HTML");
    });
    test("SelectField renders icon options in the trigger", () => {
        const html = renderToStaticMarkup(<SelectField label="Mode" value="time" onChange={() => {}} options={[{ id: "time", label: "Time", icon: <svg data-testid="clock" /> }, { id: "words", label: "Words" }]} />);
        expect(html).toContain("select-rich");
        expect(html).toContain("Time");
    });
    test("FileKey renders a key button", () => {
        expect(renderToStaticMarkup(<FileKey onSelect={() => {}}>Upload</FileKey>)).toContain("Upload");
    });
});

describe("kit feedback", () => {
    test("LoadingRow is a polite status", () => {
        expect(renderToStaticMarkup(<LoadingRow>Loading…</LoadingRow>)).toMatch(/role="status"[^>]*aria-live="polite"|aria-live="polite"[^>]*role="status"/);
    });
    test("KeyProgress exposes name and value", () => {
        const html = renderToStaticMarkup(<KeyProgress label="Accuracy" value={60} tone="success" />);
        expect(html).toContain('aria-label="Accuracy"');
        expect(html).toContain('aria-valuenow="60"');
    });
    test("CardHeading renders the requested heading level", () => {
        expect(renderToStaticMarkup(<CardHeading>Title</CardHeading>)).toMatch(/<h2[^>]*>Title<\/h2>/);
        expect(renderToStaticMarkup(<CardHeading level={4}>Title</CardHeading>)).toMatch(/<h4[^>]*>Title<\/h4>/);
    });
    test("PassageAccordion keeps its content in the HTML", () => {
        expect(renderToStaticMarkup(<PassageAccordion title="View passage">Secret words</PassageAccordion>)).toContain("Secret words");
    });
    test("FaqList renders guide links for entries with guideHref only", () => {
        const html = renderToStaticMarkup(<FaqList faqs={[{ question: "A?", answer: "a", guideHref: "/learn/" }, { question: "B?", answer: "b" }]} />);
        expect(html.match(/href="\/learn\/"/g)?.length).toBe(1);
    });
});
