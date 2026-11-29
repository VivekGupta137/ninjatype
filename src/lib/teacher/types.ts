/**
 * Shared contract for the teacher/classroom feature (plan: plan/feature/teacher.md).
 * Imported by the server (src/server/account/teacher*.ts), the client API (src/lib/teacher/api.ts) and all UI.
 * Change this file only with the lead; every worker codes against it.
 */
import type { TypingSession } from "@/store/history";

export const TEACHER_LIMITS = { freeStudents: 3, premiumStudents: 500, joinCodeLength: 8, feedbackMax: 1000, challengeTextMax: 2000, challengeTitleMax: 80 } as const;
/** Unambiguous join-code alphabet (no 0/O/1/I/L). */
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PRICING = { premiumMonthlyUsd: 5.99, premiumYearlyUsd: 50 } as const;

export type TeacherPlan = "free" | "premium" | "school";
/** `paused` = teacher plan lapsed: read-only roster entry, no new challenges/feedback. */
export type LinkStatus = "pending" | "active" | "paused" | "removed" | "left";
export type ChallengeKind = "text" | "words" | "time";
export type ChallengeStatus = "draft" | "active" | "closed";

export interface TeacherBilling { status: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean; source: "dodo" | "grant" | null }
/** Teacher profile as seen by its owner (joinCode is private to the owner). */
export interface TeacherState {
    displayName: string; school: string | null; joinCode: string; autoAccept: boolean;
    plan: TeacherPlan;
    /** Max pending+active students for the plan. */
    studentLimit: number;
    /** Current pending+active count. */
    used: number;
    billing: TeacherBilling | null;
}
/** Summary embedded in GET /api/me. */
export interface TeacherMe { enabled: boolean; plan: TeacherPlan; studentLimit: number; used: number }
/** What a student sees about their teacher. */
export interface StudentLink {
    linkId: string; status: LinkStatus; teacherName: string; school: string | null;
    shareEnabled: boolean; requestedAt: number; acceptedAt: number | null;
    /** True when the teacher's plan limit holds this request/link back; show neutral copy only (no billing detail). */
    limited: boolean;
    unreadFeedback: number; openChallenges: number;
}

export interface RosterEntry {
    linkId: string; studentUserId: string;
    /** Teacher alias if set, else the student's display name. Never the email. */
    displayName: string; nickname: string | null; groupLabel: string | null;
    status: LinkStatus; shareEnabled: boolean;
    requestedAt: number; acceptedAt: number | null;
    lastSessionAt: number | null; sessions7d: number; sessionsTotal: number;
    avgWpm: number | null; bestWpm: number | null; avgAccuracy: number | null;
    /** Percent change of avg WPM, last 7d vs previous 7d; null if not enough data. */
    trendPct: number | null;
    unreadFromStudent: number;
}
export interface TeacherSummary {
    activeThisWeek: number; students: number; pending: number; avgWpm: number | null; avgAccuracy: number | null;
    challengesDue: number; practiceMinutes7d: number;
    /** Class avg WPM per day (YYYY-MM-DD), last 30 days. */
    wpmByDay: { day: string; wpm: number }[];
}

export interface ChallengePayload {
    /** kind text: the exact text to type (<= TEACHER_LIMITS.challengeTextMax). */
    text?: string;
    /** kind words / time: a dictionary id from the existing word lists (e.g. "english-1k"). */
    dictionary?: string;
    /** kind words: number of words. */
    wordCount?: number;
    /** kind time: seconds. */
    seconds?: number;
}
export interface Challenge {
    id: string; title: string; instructions: string; kind: ChallengeKind; payload: ChallengePayload;
    targetWpm: number | null; targetAccuracy: number | null; dueAt: number | null;
    audience: "all" | "selected"; targetLinkIds: string[]; status: ChallengeStatus; createdAt: number;
}
export interface ChallengeInput extends Omit<Challenge, "id" | "createdAt" | "status"> { status?: ChallengeStatus }
export interface ChallengeResultRow { linkId: string; displayName: string; completed: boolean; bestWpm: number | null; bestAccuracy: number | null; metTarget: boolean; completedAt: number | null }
export interface ChallengeDetail { challenge: Challenge; results: ChallengeResultRow[] }
/** Student view of a challenge. */
export interface StudentChallenge {
    id: string; title: string; instructions: string; kind: ChallengeKind; payload: ChallengePayload;
    targetWpm: number | null; targetAccuracy: number | null; dueAt: number | null;
    state: "todo" | "done" | "overdue"; bestWpm: number | null; bestAccuracy: number | null; metTarget: boolean;
}

export interface FeedbackMessage {
    id: string; linkId: string; author: "teacher" | "student"; body: string;
    sessionId: string | null; challengeId: string | null; createdAt: number; readAt: number | null;
}

/** Error body for every teacher/student endpoint. `code` is machine readable. */
export interface ApiErrorBody { error: string; code?: "limit_reached" | "not_teacher" | "invalid_code" | "rate_limited" | "paused" | "not_found" | "invalid" }

/**
 * ENDPOINTS (all JSON, session cookie auth, 401 {error} when signed out; trailing slash tolerated).
 * Ownership is checked server-side; `:id` is always a linkId.
 *
 * Teacher (requires teacher_profile except POST /api/teacher)
 *  POST   /api/teacher                      {displayName, school?} -> {teacher: TeacherState}          (become teacher, Teacher Free)
 *  GET    /api/teacher                      -> {teacher: TeacherState}                                    (404 code not_teacher if not enabled)
 *  PATCH  /api/teacher                      {displayName?, school?, autoAccept?} -> {teacher}
 *  POST   /api/teacher/code/rotate          -> {joinCode}
 *  GET    /api/teacher/roster               -> {students: RosterEntry[]}
 *  PATCH  /api/teacher/links/:id            {action?: "approve"|"decline"|"remove", groupLabel?, nickname?} -> {student: RosterEntry}
 *                                           approve beyond the plan limit -> 402 code limit_reached
 *  GET    /api/teacher/students/:id/sessions?since=<cursor> -> {sessions: TypingSession[], cursor, more}  (same paging idiom as /api/sync, page 500)
 *  GET    /api/teacher/summary              -> {summary: TeacherSummary}
 *  GET    /api/teacher/export.csv           -> text/csv (premium/school only, else 402)
 *  POST   /api/teacher/checkout             {plan: "monthly"|"yearly"} -> {url}
 *  POST   /api/teacher/billing/portal       -> {url}
 *  POST   /api/teacher/billing/confirm      {subscriptionId} -> {result}
 *  GET    /api/teacher/challenges           -> {challenges: Challenge[]}
 *  POST   /api/teacher/challenges           ChallengeInput -> {challenge}
 *  GET    /api/teacher/challenges/:cid      -> ChallengeDetail
 *  PATCH  /api/teacher/challenges/:cid      Partial<ChallengeInput> -> {challenge}
 *  DELETE /api/teacher/challenges/:cid      -> {ok:true}
 *  GET    /api/teacher/students/:id/feedback -> {messages: FeedbackMessage[]}   (marks student messages read)
 *  POST   /api/teacher/feedback             {linkIds: string[], body, sessionId?, challengeId?} -> {sent: number}
 *
 * Student
 *  GET    /api/student/teacher              -> {link: StudentLink | null}
 *  POST   /api/student/join/preview         {code} -> {teacher: {displayName, school}}   (rate limited 5/min/user; 400 code invalid_code)
 *  POST   /api/student/join                 {code} -> {link: StudentLink}  (replaces any current link; status pending unless auto-accept)
 *  POST   /api/student/share                {enabled, backfillSince?: number|null} -> {link}   (backfillSince: epoch ms; server accepts sessions via /sessions)
 *  POST   /api/student/sessions             {sessions: TypingSession[], challengeId?: string} -> {accepted: number}
 *                                           general sessions accepted only when active+shareEnabled; sessions sent with challengeId are ALWAYS accepted (active link) and counted for that challenge.
 *  DELETE /api/student/teacher              {purge: boolean} -> {ok:true}   (status left; purge deletes shared sessions)
 *  GET    /api/student/challenges           -> {challenges: StudentChallenge[]}
 *  GET    /api/student/feedback             -> {messages: FeedbackMessage[], unread: number}
 *  POST   /api/student/feedback             {body} -> {message}      (student reply, max 1000 chars)
 *  POST   /api/student/feedback/read        -> {ok:true}
 *
 * GET /api/me additionally returns: teacher?: TeacherMe | null, teacherLink?: StudentLink | null.
 * Teacher subscriptions: Dodo metadata {user_id, kind:"teacher", plan}; the Pro webhook path must ignore kind "teacher".
 */
export type { TypingSession };
