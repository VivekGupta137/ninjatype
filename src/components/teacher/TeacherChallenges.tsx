import { useCallback, useEffect, useState } from "react";
import { LoadingRow } from "@/components/ui/Feedback";
import { Card, Chip } from "@heroui/react";
import { ClipboardList, Plus } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import Notice from "@/components/ui/Notice";
import TeacherNav from "./TeacherNav";
import ChallengeBuilder from "./challenges/ChallengeBuilder";
import ChallengeDetailView from "./challenges/ChallengeDetail";
import { teacherApi, TeacherApiError } from "@/lib/teacher/api";
import { draftFromChallenge, dueLabel, emptyDraft, kindLabel, targetsLabel, type ChallengeDraft } from "@/lib/teacher/challengeRun";
import type { Challenge, ChallengeDetail, ChallengeInput, ChallengeStatus, RosterEntry } from "@/lib/teacher/types";
import "@/styles/ui.css";
import "@/styles/teacher-challenges.css";

type View = { name: "list" } | { name: "edit"; challenge: Challenge | null; draft: ChallengeDraft } | { name: "detail"; detail: ChallengeDetail };
type Load = { status: "loading" } | { status: "error"; message: string; code?: string; httpStatus?: number } | { status: "ready" };

const STATUS_CHIP: Record<ChallengeStatus, { label: string; color: "success" | "warning" | "default" }> = {
    active: { label: "Active", color: "success" }, draft: { label: "Draft", color: "warning" }, closed: { label: "Closed", color: "default" },
};

const errMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Teacher view of /teacher/challenges/: list, builder, and per-challenge completion. */
export default function TeacherChallenges() {
    const [load, setLoad] = useState<Load>({ status: "loading" });
    const [challenges, setChallenges] = useState<Challenge[]>([]);
    const [roster, setRoster] = useState<RosterEntry[]>([]);
    const [view, setView] = useState<View>({ name: "list" });
    const [completion, setCompletion] = useState<Record<string, string>>({});
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [assignIds, setAssignIds] = useState<string[]>([]);

    const refresh = useCallback(async () => {
        const [list, r] = await Promise.all([teacherApi.challenges(), teacherApi.roster()]);
        setChallenges(list.challenges);
        setRoster(r.students);
        return r.students;
    }, []);

    useEffect(() => {
        let alive = true;
        const assign = (new URLSearchParams(window.location.search).get("assign") ?? "").split(",").map(s => s.trim()).filter(Boolean);
        refresh()
            .then(students => {
                if (!alive) return;
                setLoad({ status: "ready" });
                if (assign.length) {
                    const ids = students.filter(s => s.status === "active" && (assign.includes(s.linkId) || assign.includes(s.studentUserId))).map(s => s.linkId);
                    setAssignIds(ids);
                    if (ids.length) {
                        setView({ name: "edit", challenge: null, draft: { ...emptyDraft(), audience: "selected", targetLinkIds: ids } });
                    }
                }
            })
            .catch(e => { if (alive) setLoad({ status: "error", message: errMessage(e, "Couldn't load challenges."), code: e instanceof TeacherApiError ? e.code : undefined, httpStatus: e instanceof TeacherApiError ? e.status : undefined }); });
        return () => { alive = false; };
    }, [refresh]);

    // Completion x/y for the active challenges, fetched after the list renders.
    useEffect(() => {
        let alive = true;
        challenges.filter(c => c.status === "active").forEach(c => {
            teacherApi.challenge(c.id).then(d => {
                if (!alive) return;
                const done = d.results.filter(r => r.completed).length;
                setCompletion(prev => ({ ...prev, [c.id]: `${done}/${d.results.length} done` }));
            }).catch(() => { /* completion stays blank */ });
        });
        return () => { alive = false; };
    }, [challenges]);

    const openDetail = async (id: string) => {
        setActionError(null);
        try { setView({ name: "detail", detail: await teacherApi.challenge(id) }); } catch (e) { setActionError(errMessage(e, "Couldn't open the challenge.")); }
    };
    const save = async (current: Challenge | null, input: ChallengeInput): Promise<string | null> => {
        try {
            if (current) await teacherApi.updateChallenge(current.id, input); else await teacherApi.createChallenge(input);
            await refresh();
            setView({ name: "list" });
            return null;
        } catch (e) {
            return e instanceof TeacherApiError && e.code === "paused" ? "Your plan is paused, so you can't publish new challenges right now." : errMessage(e, "Couldn't save the challenge.");
        }
    };
    const setStatus = async (c: Challenge, status: ChallengeStatus) => {
        setActionError(null);
        try { await teacherApi.updateChallenge(c.id, { status }); await refresh(); } catch (e) { setActionError(errMessage(e, "Couldn't update the challenge.")); }
    };
    const remove = async (id: string) => {
        setActionError(null);
        try { await teacherApi.deleteChallenge(id); setConfirmDelete(null); await refresh(); } catch (e) { setActionError(errMessage(e, "Couldn't delete the challenge.")); }
    };

    if (load.status === "loading") return <div className="chl-page" aria-busy="true"><TeacherNav current="challenges" /><LoadingRow>Loading challenges…</LoadingRow></div>;
    if (load.status === "error") {
        return (
            <div className="chl-page">
                <TeacherNav current="challenges" />
                <Notice tone="danger" role="alert">{load.httpStatus === 401 ? "Sign in to manage challenges." : load.code === "not_teacher" ? "Turn on teacher tools to create challenges." : load.message}</Notice>
                <div className="chl-actions">
                    {load.httpStatus === 401 && <KeyLink href="/account/" variant="primary">Sign in</KeyLink>}
                    {load.code === "not_teacher" && <KeyLink href="/teacher/dashboard/" variant="primary">Set up teacher tools</KeyLink>}
                </div>
            </div>
        );
    }

    if (view.name === "edit") {
        return (
            <div className="chl-page">
                <TeacherNav current="challenges" />
                <ChallengeBuilder key={view.challenge?.id ?? "new"} initial={view.draft} editing={view.challenge} roster={roster}
                    onSave={input => save(view.challenge, input)} onCancel={() => setView({ name: "list" })} />
            </div>
        );
    }
    if (view.name === "detail") {
        const { challenge } = view.detail;
        return (
            <div className="chl-page">
                <TeacherNav current="challenges" />
                <ChallengeDetailView detail={view.detail} onBack={() => setView({ name: "list" })} onEdit={() => setView({ name: "edit", challenge, draft: draftFromChallenge(challenge) })} />
            </div>
        );
    }

    return (
        <div className="chl-page">
            <TeacherNav current="challenges" />
            <PageHeader title="Challenges" lede="Set a text, a word count or a timed test. Students see it on their classroom page and results always come back to you."
                actions={<KeyButton variant="primary" onPress={() => setView({ name: "edit", challenge: null, draft: { ...emptyDraft(), ...(assignIds.length ? { audience: "selected" as const, targetLinkIds: assignIds } : {}) } })}><Plus size={16} aria-hidden="true" />New challenge</KeyButton>} />
            {actionError && <Notice tone="danger" role="alert">{actionError}</Notice>}
            {challenges.length === 0 ? (
                <Card variant="secondary"><Card.Content className="card-empty"><ClipboardList size={28} aria-hidden="true" /><Card.Title>No challenges yet</Card.Title><Card.Description>Create one and publish it to your students.</Card.Description></Card.Content></Card>
            ) : (
                <ul className="chl-list">
                    {challenges.map(c => {
                        const chip = STATUS_CHIP[c.status];
                        return (
                            <li key={c.id} className="chl-item">
                                <div className="chl-item-main">
                                    <p className="chl-item-title">{c.title}</p>
                                    <div className="chl-meta">
                                        <Chip size="sm" variant="soft" color={chip.color}><Chip.Label>{chip.label}</Chip.Label></Chip>
                                        <Chip size="sm" variant="soft"><Chip.Label>{kindLabel(c.kind)}</Chip.Label></Chip>
                                        <span>{dueLabel(c.dueAt)}</span>
                                        <span>{c.audience === "all" ? "All students" : `${c.targetLinkIds.length} selected`}</span>
                                        <span>Target: {targetsLabel(c)}</span>
                                        {completion[c.id] && <span>{completion[c.id]}</span>}
                                    </div>
                                    {confirmDelete === c.id && (
                                        <Notice tone="danger" role="alert" icon={false} actions={<div className="chl-actions">
                                            <KeyButton size="sm" variant="danger" onPress={() => void remove(c.id)}>Delete</KeyButton>
                                            <KeyButton size="sm" variant="ghost" onPress={() => setConfirmDelete(null)}>Keep</KeyButton>
                                        </div>}>Delete "{c.title}" and its results? This can't be undone.</Notice>
                                    )}
                                </div>
                                <div className="chl-actions">
                                    <KeyButton size="sm" variant="secondary" onPress={() => void openDetail(c.id)}>Results</KeyButton>
                                    <KeyButton size="sm" variant="ghost" onPress={() => setView({ name: "edit", challenge: c, draft: draftFromChallenge(c) })}>Edit</KeyButton>
                                    {c.status === "draft" && <KeyButton size="sm" variant="ghost" onPress={() => void setStatus(c, "active")}>Publish</KeyButton>}
                                    {c.status === "active" && <KeyButton size="sm" variant="ghost" onPress={() => void setStatus(c, "closed")}>Close</KeyButton>}
                                    {c.status === "closed" && <KeyButton size="sm" variant="ghost" onPress={() => void setStatus(c, "active")}>Reopen</KeyButton>}
                                    <KeyButton size="sm" variant="ghost" onPress={() => setConfirmDelete(c.id)}>Delete</KeyButton>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
