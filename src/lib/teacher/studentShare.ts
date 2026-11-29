import type { TypingSession } from "@/store/history";
import { stableId } from "@/lib/historySync";
import type { StudentLink } from "./types";

/** Pure rules for forwarding a student's sessions to their teacher (no I/O). */

export const SEND_BATCH = 200;
/** Oldest sent ids are dropped past this size; the server ignores duplicates by session id anyway. */
export const SENT_CAP = 5000;
const DAY_MS = 86_400_000;

/** Which part of the existing history the student chooses to send when sharing starts. */
export type BackfillRange = "none" | "30" | "90" | "all";

/** Epoch ms from which sessions are eligible to be shared. `all` is 0, `none` is now (new sessions only). */
export function backfillSince(range: BackfillRange, now: number): number {
    if (range === "all") return 0;
    if (range === "none") return now;
    return now - Number(range) * DAY_MS;
}

/** Per-device record of what was already sent to one teacher link. */
export interface SentRecord { linkId: string; since: number; ids: string[] }

export function parseSentRecord(raw: string | null): SentRecord | null {
    if (!raw) return null;
    try {
        const v = JSON.parse(raw) as Partial<SentRecord>;
        if (typeof v.linkId !== "string" || typeof v.since !== "number" || !Array.isArray(v.ids)) return null;
        return { linkId: v.linkId, since: v.since, ids: v.ids.filter((id): id is string => typeof id === "string") };
    } catch { return null; }
}

/** The record applies to this link only; a new teacher starts a new record that shares new sessions only. */
export const recordFor = (record: SentRecord | null, linkId: string, now: number): SentRecord =>
    record && record.linkId === linkId ? record : { linkId, since: now, ids: [] };

/** True when general sessions may be forwarded (challenge results are sent separately and always). */
export const canForward = (link: StudentLink | null): link is StudentLink => !!link && link.status === "active" && link.shareEnabled;

/** Unsent sessions inside the chosen range, oldest first (the teacher's timeline stays in order). */
export function pendingSessions(sessions: TypingSession[], record: SentRecord): TypingSession[] {
    const sent = new Set(record.ids);
    return sessions
        .map(s => (s.id ? s : { ...s, id: stableId(s) }))
        .filter(s => s.timestamp >= record.since && !sent.has(s.id!))
        .sort((a, b) => a.timestamp - b.timestamp);
}

export const batches = <T,>(items: T[], size = SEND_BATCH): T[][] => {
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
};

export function markSent(record: SentRecord, sessions: TypingSession[]): SentRecord {
    const ids = [...new Set([...record.ids, ...sessions.map(s => s.id!)])];
    return { ...record, ids: ids.length > SENT_CAP ? ids.slice(ids.length - SENT_CAP) : ids };
}

/** Whether one session has reached the teacher (used for the "Shared with teacher" chip). */
export const isShared = (record: SentRecord | null, link: StudentLink | null, session: TypingSession): boolean =>
    canForward(link) && !!record && record.linkId === link.linkId && (session.timestamp >= record.since || record.ids.includes(session.id ?? stableId(session)));

export const cleanJoinCode = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
