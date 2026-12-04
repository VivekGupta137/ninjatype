import type { ReactNode } from "react";
import { Accordion } from "@heroui/react";
import { ChevronDown } from "lucide-react";
import "@/styles/ui.css";

/** Compact one-item accordion for secondary text ("View passage", "How it works"). Collapsed by default; the content stays in the HTML. */
export default function PassageAccordion({ title, children, defaultOpen, className = "" }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
    return (
        <Accordion variant="surface" className={`passage-accordion ${className}`.trim()} defaultExpandedKeys={defaultOpen ? ["item"] : []}>
            <Accordion.Item id="item">
                <Accordion.Heading><Accordion.Trigger>{title}<Accordion.Indicator><ChevronDown /></Accordion.Indicator></Accordion.Trigger></Accordion.Heading>
                <Accordion.Panel><Accordion.Body>{children}</Accordion.Body></Accordion.Panel>
            </Accordion.Item>
        </Accordion>
    );
}
