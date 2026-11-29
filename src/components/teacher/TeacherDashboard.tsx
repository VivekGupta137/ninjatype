import { useCallback, useEffect, useState } from "react";
import { Alert, Chip } from "@heroui/react";
import { Activity, CalendarClock, Clock, Gauge, Target } from "lucide-react";
import { MetricCard } from "@/components/analytics/ResultOverview";
import TeacherNav from "./TeacherNav";
import TeacherGate, { Loading } from "./dashboard/TeacherGate";
import UsageMeter from "./dashboard/UsageMeter";
import JoinCodeCard from "./dashboard/JoinCodeCard";
import PendingRequests from "./dashboard/PendingRequests";
import ClassChart from "./dashboard/ClassChart";
import RosterTable from "./dashboard/RosterTable";
import FeedbackModal from "./dashboard/FeedbackModal";
import UpgradeModal from "./dashboard/UpgradeModal";
import { teacherApi } from "@/lib/teacher/api";
import type { RosterEntry, TeacherState, TeacherSummary } from "@/lib/teacher/types";
import "@/styles/teacher-dashboard.css";

function Dashboard({ teacher, setTeacher }: { teacher: TeacherState; setTeacher: (t: TeacherState) => void }) {
    const [roster, setRoster] = useState<RosterEntry[] | null>(null);
    const [summary, setSummary] = useState<TeacherSummary | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [feedbackFor, setFeedbackFor] = useState<string[] | null>(null);
    const [sentNotice, setSentNotice] = useState<string | null>(null);
    const [upgrade, setUpgrade] = useState(false);

    const load = useCallback(async () => {
        try {
            const [r, s] = await Promise.all([teacherApi.roster(), teacherApi.summary()]);
            setRoster(r.students); setSummary(s.summary); setError(null);
        } catch (e) { setError(e instanceof Error ? e.message : "Could not load your roster."); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const onRequestChanged = async () => {
        await load();
        try { setTeacher((await teacherApi.get()).teacher); } catch { /* usage meter refreshes on next load */ }
    };

    const pending = (roster ?? []).filter(r => r.status === "pending");
    const students = (roster ?? []).filter(r => r.status !== "pending" && r.status !== "removed" && r.status !== "left");
    const paused = students.filter(r => r.status === "paused").length;

    return (
        <div className="tdb-page">
            <TeacherNav current="dashboard" />
            <header className="tdb-header">
                <div><h1>Teacher dashboard</h1><p className="tdb-lede">{teacher.displayName}{teacher.school ? ` · ${teacher.school}` : ""}</p></div>
                <UsageMeter teacher={teacher} />
            </header>
            {paused > 0 && <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Title>{paused} {paused === 1 ? "student is" : "students are"} paused</Alert.Title><Alert.Description>Your plan limit is lower than your roster. Paused students are read-only until you upgrade.</Alert.Description></Alert.Content></Alert>}
            {sentNotice && <p className="tdb-status" role="status">{sentNotice}</p>}
            {error && <p className="tdb-status" role="alert">{error}</p>}
            <div className="tdb-top">
                <JoinCodeCard teacher={teacher} />
                <PendingRequests pending={pending} onChanged={() => { void onRequestChanged(); }} onLimit={() => setUpgrade(true)} />
            </div>
            {!roster && !error ? <Loading label="Loading your class…" /> : roster && (
                <>
                    <section className="tdb-metrics" aria-label="Class summary">
                        <MetricCard icon={<Activity size={16} />} label="Active this week" value={summary?.activeThisWeek ?? 0} unit={`of ${summary?.students ?? students.length}`} tone="success" />
                        <MetricCard icon={<Gauge size={16} />} label="Class avg speed" value={summary?.avgWpm != null ? Math.round(summary.avgWpm) : "–"} unit="WPM" tone="primary" />
                        <MetricCard icon={<Target size={16} />} label="Avg accuracy" value={summary?.avgAccuracy != null ? Math.round(summary.avgAccuracy) : "–"} unit="%" tone="primary" />
                        <MetricCard icon={<Clock size={16} />} label="Practice, 7 days" value={summary?.practiceMinutes7d ?? 0} unit="min" />
                        <MetricCard icon={<CalendarClock size={16} />} label="Challenges due" value={summary?.challengesDue ?? 0} chip={summary && summary.challengesDue > 0 ? <Chip size="sm" variant="soft" color="warning"><Chip.Label>Needs attention</Chip.Label></Chip> : undefined} tone="warning" />
                    </section>
                    <ClassChart data={summary?.wpmByDay ?? []} />
                    <RosterTable rows={students} onFeedback={setFeedbackFor} />
                </>
            )}
            <FeedbackModal isOpen={feedbackFor !== null} linkIds={feedbackFor ?? []} onClose={() => setFeedbackFor(null)} onSent={n => setSentNotice(`Feedback sent to ${n} ${n === 1 ? "student" : "students"}.`)} />
            <UpgradeModal isOpen={upgrade} onClose={() => setUpgrade(false)} />
        </div>
    );
}

/** /teacher/dashboard/: usage, join code, requests, class summary and roster. */
export default function TeacherDashboard() {
    return <TeacherGate>{(teacher, setTeacher) => <Dashboard teacher={teacher} setTeacher={setTeacher} />}</TeacherGate>;
}
