import { useMemo } from "react";
import { useStore } from "@nanostores/react";
import { ArrowRight } from "lucide-react";
import KeyLink from "@/components/ui/KeyLink";
import { ProBadge, useIsPro } from "@/components/ui/ProBadge";
import { $learnProgress } from "@/store/learn";
import type { FingerType } from "@/constants/fingerKeys";
import { weakFromLessons } from "@/lib/learn/weakFromLessons";

/** After a finger drill: weak keys from the lesson become a targeted drill on /training/ (Pro). Renders nothing when there is nothing to say. */
export default function LessonKeysNudge({ finger }: { finger: FingerType }) {
    const progress = useStore($learnProgress);
    const pro = useIsPro();
    const weak = useMemo(() => weakFromLessons(progress).filter(item => item.finger === finger), [progress, finger]);
    if (!weak.length) return null;
    const keys = [...new Set(weak.flatMap(item => item.keys.map(k => k.key.toUpperCase())))].slice(0, 3);
    return (
        <p className="practice-keys-nudge">
            <span>Slowest or least accurate so far: {keys.map(k => <kbd className="analytics-key" key={k}>{k}</kbd>)}</span>
            <KeyLink size="sm" variant="ghost" href={`/training/?finger=${finger}#from-lessons`}>{!pro && <ProBadge />}Fix these keys<ArrowRight size={13} aria-hidden="true" /></KeyLink>
        </p>
    );
}
