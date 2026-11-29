import { useEffect, useState } from "react";
import { Card, Chip } from "@heroui/react";
import KeyLink from "@/components/ui/KeyLink";
import { studentApi } from "@/lib/teacher/api";
import { dueLabel, groupStudentChallenges, kindLabel, targetsLabel } from "@/lib/teacher/challengeRun";
import type { StudentChallenge } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-challenges.css";

const STATE_CHIP = {
    todo: { label: "To do", color: "accent" },
    overdue: { label: "Overdue", color: "warning" },
    done: { label: "Done", color: "success" },
} as const;

function Row({ c }: { c: StudentChallenge }) {
    const chip = STATE_CHIP[c.state];
    return (
        <li className="chl-item">
            <div className="chl-item-main">
                <p className="chl-item-title">{c.title}</p>
                <div className="chl-meta">
                    <Chip size="sm" variant="soft" color={chip.color}><Chip.Label>{chip.label}</Chip.Label></Chip>
                    <span>{kindLabel(c.kind)}</span>
                    <span>{dueLabel(c.dueAt)}</span>
                    <span>Target: {targetsLabel(c)}</span>
                    {c.state === "done" && c.bestWpm != null && <span>Best {Math.round(c.bestWpm)} WPM{c.bestAccuracy != null && `, ${Math.round(c.bestAccuracy)}%`} · {c.metTarget ? "Target met" : "Target not met"}</span>}
                </div>
            </div>
            <KeyLink href={`/classroom/challenge/?id=${encodeURIComponent(c.id)}`} size="sm" variant={c.state === "done" ? "secondary" : "primary"}>{c.state === "done" ? "Try again" : "Start"}</KeyLink>
        </li>
    );
}

/** Student challenge list on /classroom/: To do / Overdue / Done. */
export default function ChallengesPanel() {
    const [list, setList] = useState<StudentChallenge[] | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let alive = true;
        studentApi.challenges().then(r => { if (alive) setList(r.challenges); }).catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, []);

    // Nothing to show until the student has a teacher who has set challenges (or the request failed quietly).
    if (failed || !list || list.length === 0) return null;
    const groups = groupStudentChallenges(list);
    const sections = [["Overdue", groups.overdue], ["To do", groups.todo], ["Done", groups.done]] as const;
    return (
        <section className="chl-group" aria-labelledby="chl-student-title">
            <Card className="chl-intro">
                <h2 className="chl-h2" id="chl-student-title">Challenges from your teacher</h2>
                {sections.map(([title, items]) => items.length > 0 && (
                    <div className="chl-group" key={title}>
                        <h3 className="chl-group-title">{title} ({items.length})</h3>
                        <ul className="chl-list">{items.map(c => <Row key={c.id} c={c} />)}</ul>
                    </div>
                ))}
            </Card>
        </section>
    );
}
