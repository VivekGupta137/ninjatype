import type { ReactNode } from "react";
import { Accordion } from "@heroui/react";
import { ChevronDown } from "lucide-react";
import "@/styles/ui.css";

/** Collapsed SEO guide under a practice tool. The copy stays in the server HTML (collapsed panel), the FAQ slot follows it. */
export default function PracticeGuideAccordion({ title, children, faq }: { title: string; children?: ReactNode; faq?: ReactNode }) {
    return (
        <section className="practice-guide" aria-label={title}>
            <Accordion variant="default" className="faq-list faq-list--ghost practice-guide-content">
                <Accordion.Item id="guide">
                    <Accordion.Heading>
                        <Accordion.Trigger>
                            <span className="faq-list__q">{title}</span>
                            <Accordion.Indicator><ChevronDown /></Accordion.Indicator>
                        </Accordion.Trigger>
                    </Accordion.Heading>
                    <Accordion.Panel><Accordion.Body><div className="practice-guide-copy">{children}</div></Accordion.Body></Accordion.Panel>
                </Accordion.Item>
            </Accordion>
            {faq}
        </section>
    );
}
