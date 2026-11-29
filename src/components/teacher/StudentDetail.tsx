import { lazy, Suspense, useEffect, useState } from "react";
import { Card, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { ArrowLeft } from "lucide-react";
import KeyLink from "@/components/ui/KeyLink";
import TeacherNav from "./TeacherNav";
import FeedbackThread from "./FeedbackThread";
import StudentHeader from "./detail/StudentHeader";
import StudentOverview from "./detail/StudentOverview";
import { newestFirst } from "./detail/studentStats";
import { teacherApi, TeacherApiError } from "@/lib/teacher/api";
import type { RosterEntry, TypingSession } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-detail.css";

const StudentAnalytics = lazy(() => import("./detail/StudentAnalytics"));
type Tab = "overview" | "analytics" | "feedback";
const TABS: { id: Tab; label: string }[] = [{ id: "overview", label: "Overview" }, { id: "analytics", label: "Analytics" }, { id: "feedback", label: "Feedback" }];

type LoadState =
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "missing" }
    | { kind: "ready"; student: RosterEntry; sessions: TypingSession[] };

function Back() {
    return <KeyLink href="/teacher/dashboard/" variant="ghost" size="sm"><ArrowLeft size={14} aria-hidden="true" />Back to dashboard</KeyLink>;
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
    return (
        <Card className="tdt-empty"><Card.Content>
            <h2>{title}</h2>
            {children}
        </Card.Content></Card>
    );
}

export default function StudentDetail() {
    const [state, setState] = useState<LoadState>({ kind: "loading" });
    const [tab, setTab] = useState<Tab>("overview");
    const [linkId, setLinkId] = useState<string | null | undefined>(undefined);

    useEffect(() => { setLinkId(new URLSearchParams(window.location.search).get("id")); }, []);

    useEffect(() => {
        if (!linkId) return;
        let live = true;
        setState({ kind: "loading" });
        (async () => {
            try {
                const { students } = await teacherApi.roster();
                const student = students.find(s => s.linkId === linkId);
                if (!student) { if (live) setState({ kind: "missing" }); return; }
                const sessions = student.status === "active" || student.status === "paused" ? newestFirst(await teacherApi.allSessions(linkId)) : [];
                if (live) setState({ kind: "ready", student, sessions });
            } catch (e) {
                if (!live) return;
                if (e instanceof TeacherApiError && e.status === 404 && e.code !== "not_teacher") setState({ kind: "missing" });
                else setState({ kind: "error", message: (e as Error).message });
            }
        })();
        return () => { live = false; };
    }, [linkId]);

    const shell = (children: React.ReactNode) => (
        <div className="tdt-page">
            <TeacherNav current="student" />
            <div className="tdt-back"><Back /></div>
            {children}
        </div>
    );

    if (linkId === undefined || (linkId && state.kind === "loading")) return shell(<p className="tdt-note" role="status">Loading student…</p>);
    if (!linkId) return shell(<Notice title="No student selected"><p>Open a student from your dashboard to see their progress.</p></Notice>);
    if (state.kind === "error") return shell(<Notice title="Could not load this student"><p role="alert" className="tdt-error">{state.message}</p></Notice>);
    if (state.kind === "missing") return shell(<Notice title="Student not found"><p>This student does not exist or is not in your class.</p></Notice>);
    if (state.kind !== "ready") return null;

    const { student, sessions } = state;
    const paused = student.status === "paused";
    const noSessions = sessions.length === 0;

    return shell(
        <>
            <StudentHeader student={student} onChange={s => setState({ kind: "ready", student: s, sessions })} onRemoved={() => { window.location.href = "/teacher/dashboard/"; }} />
            {paused && <p className="tdt-banner" role="status">This link is paused because your plan limit was reached. The student’s data is read-only until it resumes.</p>}
            <ToggleButtonGroup className="key-group tdt-tabs" aria-label="Student sections" selectionMode="single" disallowEmptySelection selectedKeys={new Set([tab])}
                onSelectionChange={keys => { const v = Array.from(keys)[0] as Tab | undefined; if (v) setTab(v); }}>
                {TABS.map(t => <ToggleButton key={t.id} id={t.id} className="key-btn key-btn--ghost">{t.label}</ToggleButton>)}
            </ToggleButtonGroup>

            {tab === "feedback" ? <FeedbackThread linkId={student.linkId} sessions={sessions} disabled={paused} />
                : noSessions ? (
                    <Notice title={student.status === "pending" ? "Waiting for approval" : student.shareEnabled ? "No practice shared yet" : "Not sharing practice yet"}>
                        <p>{student.status === "pending" ? "Approve this student from the dashboard to see their progress." : student.shareEnabled ? "Once they complete a typing test it will appear here." : "This student has not shared their practice history with you yet. Challenge results will still appear here once they complete one."}</p>
                    </Notice>
                ) : tab === "overview" ? <StudentOverview sessions={sessions} />
                : <Suspense fallback={<p className="tdt-note" role="status">Loading analytics…</p>}><StudentAnalytics sessions={sessions} /></Suspense>}
        </>,
    );
}
