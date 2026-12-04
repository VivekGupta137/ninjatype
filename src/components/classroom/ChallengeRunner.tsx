import { useCallback, useEffect, useRef, useState } from "react";
import { LoadingRow } from "@/components/ui/Feedback";
import { useStore } from "@nanostores/react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Chip, Spinner } from "@heroui/react";
import PageHeader from "@/components/ui/PageHeader";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import KeyboardContainer from "@/components/KeyboardContainer";
import SessionResults from "@/components/analytics/SessionResults";
import ChallengeIntro from "./challengeIntro";
import { KBTYPINGSTATE } from "@/constants/keyboardState";
import { studentApi, TeacherApiError } from "@/lib/teacher/api";
import { buildChallengeMaterial, challengeRun, judgeResult, sendWithRetry, targetsLabel } from "@/lib/teacher/challengeRun";
import type { StudentChallenge } from "@/lib/teacher/types";
import { $completedSession } from "@/store/analytics";
import { $kbState, $kbTypingState } from "@/store/keyboard";
import { endCustomRun, startCustomRun } from "@/store/customPractice";
import type { TypingSession } from "@/store/history";
import "@/styles/my-material.css";
import "@/styles/teacher-challenges.css";

type Load = { status: "loading" } | { status: "error"; message: string; signedOut?: boolean } | { status: "ready"; challenge: StudentChallenge };
type Send = "idle" | "sending" | "sent" | "failed";

async function fetchWords(dictionary: string): Promise<string[]> {
    const res = await fetch(`/api/words/${encodeURIComponent(dictionary)}/`);
    if (!res.ok) throw new Error("words");
    const data = (await res.json()) as { words?: string[] };
    return Array.isArray(data.words) ? data.words : [];
}

/** /classroom/challenge/?id=<id>: intro, locked typing run, result vs targets, and report to the teacher. */
export default function ChallengeRunner() {
    const [load, setLoad] = useState<Load>({ status: "loading" });
    const [running, setRunning] = useState(false);
    const [startError, setStartError] = useState<string | null>(null);
    const [send, setSend] = useState<Send>("idle");
    const typingState = useStore($kbTypingState);
    const kbState = useStore($kbState);
    const session = useStore($completedSession);
    const sentFor = useRef<string | null>(null);
    const challenge = load.status === "ready" ? load.challenge : null;

    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get("id");
        if (!id) { setLoad({ status: "error", message: "This challenge link is missing its id." }); return; }
        let alive = true;
        studentApi.challenges()
            .then(r => {
                if (!alive) return;
                const found = r.challenges.find(c => c.id === id);
                setLoad(found ? { status: "ready", challenge: found } : { status: "error", message: "We couldn't find this challenge. It may have been closed or removed." });
            })
            .catch(e => { if (alive) setLoad({ status: "error", message: e instanceof Error ? e.message : "Couldn't load the challenge.", signedOut: e instanceof TeacherApiError && e.status === 401 }); });
        const leave = () => endCustomRun();
        document.addEventListener("astro:before-swap", leave);
        return () => { alive = false; document.removeEventListener("astro:before-swap", leave); leave(); };
    }, []);

    // Global styles hide the keyboard and reveal results from these body attributes.
    useEffect(() => {
        document.body.setAttribute("data-kb-state", String(kbState));
        document.body.setAttribute("data-kb-typing-state", String(typingState));
    }, [kbState, typingState]);
    useEffect(() => () => {
        document.body.removeAttribute("data-kb-state");
        document.body.removeAttribute("data-kb-typing-state");
    }, []);

    const begin = useCallback(async () => {
        if (!challenge) return;
        setStartError(null);
        let words: string[] | null = null;
        if (challenge.kind !== "text") {
            try { words = await fetchWords(challenge.payload.dictionary ?? "1k"); } catch { setStartError("Couldn't load the word list. Check your connection and try again."); return; }
        }
        const material = buildChallengeMaterial(challenge, words);
        if (!material) { setStartError("This challenge has no text to type. Ask your teacher to check it."); return; }
        setSend("idle");
        sentFor.current = null;
        setRunning(true);
        startCustomRun(challengeRun(challenge, material));
    }, [challenge]);

    const report = useCallback(async (done: TypingSession) => {
        if (!challenge) return;
        setSend("sending");
        const ok = await sendWithRetry(() => studentApi.sendSessions([done], challenge.id));
        setSend(ok ? "sent" : "failed");
    }, [challenge]);

    // The keyboard saves the finished session to local history; report it to the teacher exactly once.
    const completed = running && typingState === KBTYPINGSTATE.COMPLETED && !!session;
    useEffect(() => {
        if (!completed || !session) return;
        const key = session.id ?? String(session.timestamp);
        if (sentFor.current === key) return;
        sentFor.current = key;
        void report(session);
    }, [completed, session, report]);

    if (load.status === "loading") return <div className="chl-page" aria-busy="true"><LoadingRow>Loading challenge…</LoadingRow></div>;
    if (load.status === "error") {
        return (
            <div className="chl-page">
                <PageHeader size="md" title="Challenge" />
                <Notice tone="danger" role="alert">{load.message}</Notice>
                <div className="chl-actions">
                    {load.signedOut && <KeyLink href="/account/" variant="primary">Sign in</KeyLink>}
                    <KeyLink href="/classroom/" variant="secondary"><ArrowLeft size={14} aria-hidden="true" />Back to classroom</KeyLink>
                </div>
            </div>
        );
    }
    const c = load.challenge;

    if (!running) {
        return (
            <div className="chl-page">
                <PageHeader size="md" title="Challenge" actions={<KeyLink href="/classroom/" variant="ghost" size="sm"><ArrowLeft size={14} aria-hidden="true" />Classroom</KeyLink>} />
                <ChallengeIntro challenge={c} label="From your teacher">
                    {startError && <Notice tone="danger" role="alert">{startError}</Notice>}
                    <div className="chl-actions"><KeyButton variant="primary" onPress={() => void begin()}>Start challenge</KeyButton></div>
                </ChallengeIntro>
            </div>
        );
    }

    const verdict = completed && session ? judgeResult(c, session) : null;
    return (
        <>
            <div id="main-container" className="mm-practice">
                <div className="chl-run-head">
                    <KeyLink href="/classroom/" variant="ghost" size="sm"><ArrowLeft size={14} aria-hidden="true" />Classroom</KeyLink>
                    <p className="chl-run-title"><strong>{c.title}</strong> · Target: {targetsLabel(c)}</p>
                    <KeyButton variant="ghost" size="sm" onPress={() => void begin()}><RotateCcw size={14} aria-hidden="true" />Restart</KeyButton>
                </div>
                <KeyboardContainer />
            </div>
            <div id="analytics-container">
                {verdict && session && (
                    <Notice className="chl-result" tone={verdict.met ? "success" : "warning"} role="status" icon={false}
                        title={<span className="chl-result-title"><Chip size="sm" variant="soft" color={verdict.met ? "success" : "warning"}><Chip.Label>{verdict.met ? "Target met" : "Target not met"}</Chip.Label></Chip>{Math.round(session.wpm)} WPM, {Math.round(session.accuracy)}% accuracy</span>}
                        actions={<div className="chl-actions">
                            <KeyButton variant="primary" onPress={() => void begin()}><RotateCcw size={16} aria-hidden="true" />Try again</KeyButton>
                            <KeyLink href="/classroom/" variant="secondary">Back to classroom</KeyLink>
                        </div>}>
                        <span className="chl-result-body">
                            <span>{verdict.summary}</span>
                            <span className="chl-send" aria-live="polite">
                                {send === "sending" && <><Spinner size="sm" aria-hidden="true" /> Sending to your teacher…</>}
                                {send === "sent" && <Chip size="sm" variant="soft" color="success"><Chip.Label>Sent to your teacher</Chip.Label></Chip>}
                                {send === "failed" && (<>
                                    <Chip size="sm" variant="soft" color="danger"><Chip.Label>Not sent yet</Chip.Label></Chip>
                                    <span>We couldn't reach the server. Your result is saved here.</span>
                                    <KeyButton size="sm" variant="secondary" onPress={() => void report(session)}>Retry sending</KeyButton>
                                </>)}
                            </span>
                            <span className="chl-note">Trying again is fine: your teacher sees your best result. This run is also in your <TextLink href="/history/">history</TextLink>.</span>
                        </span>
                    </Notice>
                )}
                <SessionResults />
            </div>
        </>
    );
}
