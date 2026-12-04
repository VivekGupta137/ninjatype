import { useEffect, useMemo, useState } from "react";
import { useStore } from "@nanostores/react";
import { Card, Chip } from "@heroui/react";
import { ArrowRight } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import KeyLink from "@/components/ui/KeyLink";
import wordData from "@/data/words-5k.json";
import { $learnProgress } from "@/store/learn";
import { saveDrill } from "@/store/trainingDrill";
import { fingerLevelFor, fingerNamesFor } from "@/lib/learnLocale";
import { localDayKey } from "@/lib/practiceJourney";
import { buildDrill } from "@/lib/training/drills";
import { lessonEvidence, weakFromLessons, type LessonWeakLevel } from "@/lib/learn/weakFromLessons";
import type { FingerType } from "@/constants/fingerKeys";

const POOL = wordData.words;

function LevelCard({ item }: { item: LessonWeakLevel }) {
    const [error, setError] = useState<string | null>(null);
    const day = localDayKey();
    const keys = item.keys.map(k => k.key);
    const drill = useMemo(() => buildDrill(keys, POOL, `${day}:lesson:${item.finger}:${item.level}`), [keys.join(""), day, item.finger, item.level]);
    const start = () => {
        if (!drill) return;
        const id = saveDrill(drill.text, day, keys);
        if (!id) return setError("Could not save the drill. Check your browser storage or make room in My material, then try again.");
        window.location.assign(`/my-material/?start=${encodeURIComponent(id)}&from=training`);
    };
    return (
        <li>
            <Card className="trn-step">
                <Card.Content className="trn-body">
                    <Chip size="sm" variant="soft"><Chip.Label>{fingerNamesFor("en")[item.finger]} · level {item.level}</Chip.Label></Chip>
                    <h3>{fingerLevelFor("en", item.finger, item.level).name}</h3>
                    <ul className="trn-evidence" aria-label="Why these keys">{item.keys.map(k => <li key={k.key}>{lessonEvidence(k)}</li>)}</ul>
                    {drill ? <>
                        <p className="trn-step-note">Preview: {drill.text.split(" ").slice(0, 8).join(" ")}…</p>
                        <KeyButton size="sm" variant="primary" onPress={start}>Practise {keys.map(k => k.toUpperCase()).join(", ")}<ArrowRight size={14} aria-hidden="true" /></KeyButton>
                    </> : <p className="trn-step-note">Not enough matching words for a drill on these keys yet.</p>}
                    {error && <Notice tone="danger" role="alert">{error}</Notice>}
                </Card.Content>
            </Card>
        </li>
    );
}

/** Keys your finger lessons flagged, as targeted drills. Pro (the whole page is gated). */
export default function LessonKeys() {
    const progress = useStore($learnProgress);
    const [finger, setFinger] = useState<FingerType | null>(null);
    useEffect(() => {
        const asked = new URLSearchParams(window.location.search).get("finger");
        if (asked && ["pointer", "middle", "ring", "pinky"].includes(asked)) setFinger(asked as FingerType);
        if (window.location.hash === "#from-lessons") document.getElementById("from-lessons")?.scrollIntoView({ block: "start" });
    }, []);
    const weak = useMemo(() => {
        const all = weakFromLessons(progress);
        return finger ? [...all.filter(i => i.finger === finger), ...all.filter(i => i.finger !== finger)] : all;
    }, [progress, finger]);
    return (
        <section className="trn-plan" id="from-lessons" aria-labelledby="trn-lessons-title">
            <div><h2 id="trn-lessons-title">From your lessons</h2><p className="trn-intro">Keys your finger lessons measured as slow or error-prone. A key needs at least 12 presses before it is flagged.</p></div>
            {weak.length ? <ol className="trn-steps" role="list">{weak.map(item => <LevelCard key={`${item.finger}-${item.level}`} item={item} />)}</ol> : (
                <Card className="acct-card">
                    <p className="acct-note">No weak keys found in your lessons yet. Keep practising; each drill adds evidence, and a single slip is never treated as a pattern.</p>
                    <div className="acct-actions"><KeyLink href="/learn/" variant="primary">Go to lessons</KeyLink></div>
                </Card>
            )}
        </section>
    );
}
