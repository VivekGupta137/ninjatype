import { Chip } from "@heroui/react";
import KeyLink from "@/components/ui/KeyLink";
import { usagePercent } from "@/lib/teacher/rosterView";
import type { TeacherState } from "@/lib/teacher/types";

const PLAN_LABEL = { free: "Teacher Free", premium: "Teacher Premium", school: "School" } as const;

/** Plan chip, student usage bar (with text) and the upgrade action. */
export default function UsageMeter({ teacher }: { teacher: TeacherState }) {
    const pct = usagePercent(teacher.used, teacher.studentLimit);
    const full = teacher.used >= teacher.studentLimit;
    return (
        <div className="tdb-usage">
            <div className="tdb-usage-top">
                <Chip size="sm" variant="soft" color={teacher.plan === "free" ? "default" : "success"}><Chip.Label>{PLAN_LABEL[teacher.plan]}</Chip.Label></Chip>
                <span className="tdb-usage-text">{teacher.used} of {teacher.studentLimit} students{full ? " (full)" : ""}</span>
                {teacher.plan === "free" && <KeyLink href="/teacher/settings/#billing" variant="primary" size="sm">Upgrade</KeyLink>}
            </div>
            <div className="tdb-meter" role="progressbar" aria-label="Students used" aria-valuemin={0} aria-valuemax={teacher.studentLimit} aria-valuenow={Math.min(teacher.used, teacher.studentLimit)} data-full={full ? "true" : undefined}>
                <span style={{ inlineSize: `${pct}%` }} />
            </div>
        </div>
    );
}
