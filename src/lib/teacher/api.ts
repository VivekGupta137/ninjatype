import type { ApiErrorBody, Challenge, ChallengeDetail, ChallengeInput, FeedbackMessage, RosterEntry, StudentChallenge, StudentLink, TeacherState, TeacherSummary, TypingSession } from "./types";

/** Typed fetch client for the teacher/student endpoints (contract in ./types.ts). Throws TeacherApiError with the server message. */
export class TeacherApiError extends Error {
    constructor(message: string, readonly status: number, readonly code?: ApiErrorBody["code"]) { super(message); }
}

/** Astro's dev server only forwards proxied API paths that end in "/"; the vite proxy strips it again. */
const apiPath = (path: string) => {
    if (!import.meta.env.DEV) return path;
    const [pathname, query] = path.split("?");
    return `${pathname.endsWith("/") ? pathname : `${pathname}/`}${query ? `?${query}` : ""}`;
};

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(apiPath(path), { method, credentials: "include", cache: "no-store", headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as Partial<ApiErrorBody>;
        throw new TeacherApiError(res.status === 429 ? "Too many attempts. Wait a minute and try again." : data.error || "Something went wrong. Try again.", res.status, data.code);
    }
    return (await res.json()) as T;
}
const get = <T,>(p: string) => call<T>("GET", p);
const post = <T,>(p: string, b: unknown = {}) => call<T>("POST", p, b);
const patch = <T,>(p: string, b: unknown) => call<T>("PATCH", p, b);
const del = <T,>(p: string, b?: unknown) => call<T>("DELETE", p, b);

export const teacherApi = {
    enable: (displayName: string, school?: string) => post<{ teacher: TeacherState }>("/api/teacher", { displayName, school }),
    get: () => get<{ teacher: TeacherState }>("/api/teacher"),
    update: (b: { displayName?: string; school?: string | null; autoAccept?: boolean }) => patch<{ teacher: TeacherState }>("/api/teacher", b),
    rotateCode: () => post<{ joinCode: string }>("/api/teacher/code/rotate"),
    roster: () => get<{ students: RosterEntry[] }>("/api/teacher/roster"),
    updateLink: (id: string, b: { action?: "approve" | "decline" | "remove"; groupLabel?: string | null; nickname?: string | null }) => patch<{ student: RosterEntry }>(`/api/teacher/links/${id}`, b),
    sessions: (id: string, since = 0) => get<{ sessions: TypingSession[]; cursor: number; more: boolean }>(`/api/teacher/students/${id}/sessions?since=${since}`),
    /** Pages through every shared session for a student. */
    async allSessions(id: string): Promise<TypingSession[]> {
        const out: TypingSession[] = []; let since = 0;
        for (let i = 0; i < 100; i++) { const r = await teacherApi.sessions(id, since); out.push(...r.sessions); since = r.cursor; if (!r.more) break; }
        return out;
    },
    summary: () => get<{ summary: TeacherSummary }>("/api/teacher/summary"),
    exportCsvUrl: "/api/teacher/export.csv",
    checkout: (plan: "monthly" | "yearly") => post<{ url: string }>("/api/teacher/checkout", { plan }),
    portal: () => post<{ url: string }>("/api/teacher/billing/portal"),
    confirmBilling: (subscriptionId: string) => post<{ result: string }>("/api/teacher/billing/confirm", { subscriptionId }),
    challenges: () => get<{ challenges: Challenge[] }>("/api/teacher/challenges"),
    createChallenge: (c: ChallengeInput) => post<{ challenge: Challenge }>("/api/teacher/challenges", c),
    challenge: (id: string) => get<ChallengeDetail>(`/api/teacher/challenges/${id}`),
    updateChallenge: (id: string, c: Partial<ChallengeInput>) => patch<{ challenge: Challenge }>(`/api/teacher/challenges/${id}`, c),
    deleteChallenge: (id: string) => del<{ ok: true }>(`/api/teacher/challenges/${id}`),
    feedback: (linkId: string) => get<{ messages: FeedbackMessage[] }>(`/api/teacher/students/${linkId}/feedback`),
    sendFeedback: (b: { linkIds: string[]; body: string; sessionId?: string; challengeId?: string }) => post<{ sent: number }>("/api/teacher/feedback", b),
};

export const studentApi = {
    teacher: () => get<{ link: StudentLink | null }>("/api/student/teacher"),
    preview: (code: string) => post<{ teacher: { displayName: string; school: string | null } }>("/api/student/join/preview", { code }),
    join: (code: string) => post<{ link: StudentLink }>("/api/student/join", { code }),
    share: (enabled: boolean, backfillSince?: number | null) => post<{ link: StudentLink }>("/api/student/share", { enabled, backfillSince }),
    sendSessions: (sessions: TypingSession[], challengeId?: string) => post<{ accepted: number }>("/api/student/sessions", { sessions, challengeId }),
    leave: (purge: boolean) => del<{ ok: true }>("/api/student/teacher", { purge }),
    challenges: () => get<{ challenges: StudentChallenge[] }>("/api/student/challenges"),
    feedback: () => get<{ messages: FeedbackMessage[]; unread: number }>("/api/student/feedback"),
    reply: (body: string) => post<{ message: FeedbackMessage }>("/api/student/feedback", { body }),
    markRead: () => post<{ ok: true }>("/api/student/feedback/read"),
};
