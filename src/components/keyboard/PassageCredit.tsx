import { useStore } from "@nanostores/react";
import { BookOpen } from "lucide-react";
import { $kbPassage } from "@/store/keyboard";
import { $customRun } from "@/store/customRun";
import { tr, type LearnLocale } from "@/lib/appLocale";
import TextLink from "@/components/ui/TextLink";
import "@/styles/ui.css";

type Credit = { book?: string; author: string; year?: number; source?: string };

/** "From <book> by <writer> (year)", linked to the public-domain text when known. */
export function PassageSourceLine({ passage, locale = "en", className = "" }: { passage: Credit; locale?: LearnLocale; className?: string }) {
    if (!passage.book) return null;
    return (
        <p className={`passage-source ${className}`.trim()}>
            <BookOpen size={16} aria-hidden="true" />
            <span>
                {tr(locale, "From", "Aus")}{" "}
                {passage.source?.startsWith("https://www.gutenberg.org/")
                    ? <TextLink href={passage.source} variant="muted"><cite>{passage.book}</cite></TextLink>
                    : <cite>{passage.book}</cite>}
                {" "}{tr(locale, "by", "von")} <strong>{passage.author}</strong>{passage.year ? ` (${passage.year})` : ""}
            </span>
        </p>
    );
}

/** Source line under the typing text in Passages mode. */
export default function PassageCredit({ locale = "en" }: { locale?: LearnLocale }) {
    const passage = useStore($kbPassage);
    const customRun = useStore($customRun);
    if (!passage?.book || customRun) return null;
    return <PassageSourceLine passage={passage} locale={locale} />;
}
