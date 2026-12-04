import { BookOpen, CaseSensitive, Clock4, FileText, Layers, Quote, ShieldCheck } from "lucide-react";
import type { SelectOptionItem } from "@/components/ui/Fields";

/** Test-mode filter options for /history/ and the teacher's student view (icons match the typing toolbar). */
export function historyModes({ strict = false }: { strict?: boolean } = {}): SelectOptionItem[] {
    return [
        { id: "all", label: "All modes", icon: <Layers /> },
        { id: "time", label: "Time", icon: <Clock4 /> },
        { id: "words", label: "Words", icon: <CaseSensitive /> },
        { id: "quotes", label: "Quotes", icon: <Quote /> },
        { id: "passages", label: "Passages", icon: <BookOpen /> },
        { id: "custom", label: "My material", icon: <FileText /> },
        ...(strict ? [{ id: "strict", label: "Strict", icon: <ShieldCheck /> }] : []),
    ];
}
