import { FaqList } from "@/components/ui/Faq";
import "@/styles/ui.css";

export interface PageFaqItem { question: string; answer: string; guideHref?: string }

/** Collapsed FAQ list for content blocks: a heading plus the kit's `FaqList` (ghost), with an optional "Read the guide" link per answer.
 *  Every answer is in the server HTML, so FAQPage schema still matches visible content. */
export default function PageFaq({ faqs, title = "Frequently asked questions" }: { faqs: PageFaqItem[]; title?: string }) {
    return (
        <section className="page-faq" aria-label={title}>
            <h3 className="page-faq__title">{title}</h3>
            <FaqList faqs={faqs} variant="ghost" />
        </section>
    );
}
