import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "@nanostores/react";
import { Alert, Card, Input, Label, TextField } from "@heroui/react";
import { GraduationCap, LoaderCircle } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { teacherApi, TeacherApiError } from "@/lib/teacher/api";
import { TEACHER_LIMITS, type TeacherState } from "@/lib/teacher/types";
import TeacherNav from "../TeacherNav";
import { $account, refreshAccount } from "@/store/account";
import "@/styles/ui.css";
import "@/styles/teacher-dashboard.css";

type Load = { s: "loading" } | { s: "error"; message: string } | { s: "none" } | { s: "ready"; teacher: TeacherState };

export const Loading = ({ label = "Loading…" }: { label?: string }) => (
    <p className="tdb-status" role="status" aria-live="polite"><LoaderCircle className="tdb-spin" size={16} aria-hidden="true" /> {label}</p>
);

function Onboarding({ defaultName, onDone }: { defaultName: string; onDone: (t: TeacherState) => void }) {
    const [name, setName] = useState(defaultName);
    const [school, setSchool] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const submit = async () => {
        if (!name.trim()) { setError("Enter the name your students will see."); return; }
        setBusy(true); setError(null);
        try { onDone((await teacherApi.enable(name.trim(), school.trim() || undefined)).teacher); }
        catch (e) { setError(e instanceof Error ? e.message : "Could not set up your classroom."); setBusy(false); }
    };
    return (
        <Card className="tdb-card tdb-onboard">
            <Card.Header>
                <div className="tdb-card-head"><GraduationCap size={18} aria-hidden="true" /><Card.Title>Set up your classroom</Card.Title></div>
                <Card.Description>Get a join code for your students. Teacher Free includes up to {TEACHER_LIMITS.freeStudents} students; upgrade any time for more.</Card.Description>
            </Card.Header>
            <Card.Content>
                <form className="tdb-form" noValidate onSubmit={e => { e.preventDefault(); void submit(); }}>
                    <TextField value={name} onChange={setName} isRequired isDisabled={busy}><Label>Name students will see</Label><Input maxLength={60} placeholder="Ms. Rivera" /></TextField>
                    <TextField value={school} onChange={setSchool} isDisabled={busy}><Label>School (optional)</Label><Input maxLength={80} placeholder="Lincoln Middle School" /></TextField>
                    {error && <Alert status="danger" role="alert"><Alert.Indicator /><Alert.Content><Alert.Description>{error}</Alert.Description></Alert.Content></Alert>}
                    <div><KeyButton variant="primary" type="submit" isDisabled={busy}>{busy ? "Setting up…" : "Create my classroom"}</KeyButton></div>
                </form>
            </Card.Content>
        </Card>
    );
}

/** Gate for teacher pages: loading/error, sign-in prompt, onboarding for non-teachers, otherwise renders children with the teacher state. */
export default function TeacherGate({ current = "dashboard", children }: { current?: "dashboard" | "settings"; children: (teacher: TeacherState, setTeacher: (t: TeacherState) => void) => ReactNode }) {
    const account = useStore($account);
    const [load, setLoad] = useState<Load>({ s: "loading" });
    useEffect(() => { void refreshAccount(); }, []);
    const signedIn = account.status === "in";
    useEffect(() => {
        if (!signedIn) return;
        let live = true;
        setLoad({ s: "loading" });
        teacherApi.get().then(r => live && setLoad({ s: "ready", teacher: r.teacher }), e => {
            if (!live) return;
            setLoad(e instanceof TeacherApiError && (e.code === "not_teacher" || e.status === 404) ? { s: "none" } : { s: "error", message: e instanceof Error ? e.message : "Could not load your classroom." });
        });
        return () => { live = false; };
    }, [signedIn]);

    const shell = (body: ReactNode) => <div className="tdb-page"><TeacherNav current={current} />{body}</div>;
    if (account.status === "loading") return shell(<Loading />);
    if (account.status === "error") return shell(<p className="tdb-status" role="alert">{account.message}</p>);
    if (account.status === "out") {
        const next = typeof window === "undefined" ? "/teacher/dashboard/" : window.location.pathname;
        return shell(
            <Card className="tdb-card tdb-onboard">
                <Card.Header><Card.Title>Sign in to manage your classroom</Card.Title><Card.Description>Teacher tools are tied to your NinjaType account.</Card.Description></Card.Header>
                <Card.Content><div className="tdb-actions"><KeyLink href={`/account/?mode=signup&next=${encodeURIComponent(next)}`} variant="primary">Create account or sign in</KeyLink></div></Card.Content>
            </Card>
        );
    }
    if (load.s === "loading") return shell(<Loading />);
    if (load.s === "error") return shell(<p className="tdb-status" role="alert">{load.message}</p>);
    if (load.s === "none") return shell(<Onboarding defaultName={account.user.name ?? ""} onDone={t => setLoad({ s: "ready", teacher: t })} />);
    return <>{children(load.teacher, t => setLoad({ s: "ready", teacher: t }))}</>;
}
