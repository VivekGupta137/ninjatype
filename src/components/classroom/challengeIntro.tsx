import type { ReactNode } from "react";
import { Card, Chip } from "@heroui/react";
import Notice from "@/components/ui/Notice";
import { Send } from "lucide-react";
import { dueLabel, kindLabel, targetsLabel } from "@/lib/teacher/challengeRun";
import type { StudentChallenge } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-challenges.css";

type Shown = Pick<StudentChallenge, "title" | "instructions" | "kind" | "payload" | "targetWpm" | "targetAccuracy" | "dueAt">;

/** What a student sees before starting. Also used for the teacher's "Preview as student". */
export default function ChallengeIntro({ challenge, children, label = "Challenge" }: { challenge: Shown; children?: ReactNode; label?: string }) {
    const { payload } = challenge;
    const content = challenge.kind === "text" ? "Type the exact text shown."
        : challenge.kind === "words" ? `Type ${payload.wordCount ?? 25} random words.`
        : `Type as much as you can in ${payload.seconds ?? 30} seconds.`;
    return (
        <Card className="chl-intro">
            <p className="chl-note">{label}</p>
            <h2 className="chl-h2">{challenge.title}</h2>
            {challenge.instructions && <p className="chl-instructions">{challenge.instructions}</p>}
            <div className="chl-facts">
                <Chip size="sm" variant="soft"><Chip.Label>{kindLabel(challenge.kind)}</Chip.Label></Chip>
                <Chip size="sm" variant="soft" color="accent"><Chip.Label>Target: {targetsLabel(challenge)}</Chip.Label></Chip>
                <Chip size="sm" variant="soft"><Chip.Label>{dueLabel(challenge.dueAt)}</Chip.Label></Chip>
            </div>
            <p className="chl-note">{content}</p>
            <Notice tone="accent" variant="outline" icon={<Send size={16} />} title="Your teacher sees this result.">Challenge results are always sent to your teacher, even if general sharing is off. Your other practice stays private.</Notice>
            {children}
        </Card>
    );
}
