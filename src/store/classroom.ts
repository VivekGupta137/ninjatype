import { atom } from "nanostores";
import { studentApi, TeacherApiError } from "@/lib/teacher/api";
import { backfillSince, batches, canForward, markSent, parseSentRecord, pendingSessions, recordFor, type BackfillRange, type SentRecord } from "@/lib/teacher/studentShare";
import type { StudentLink } from "@/lib/teacher/types";
import { $history } from "./history";

const LINK_KEY = "classroom:link";
const SENT_KEY = "classroom:sent";

/** `idle` until read after mount (server and client markup match); `ready` once the link (or its absence) is known. */
export type TeacherLinkState = { status: "idle" | "loading" | "ready"; link: StudentLink | null; signedOut?: boolean };
export const $teacherLink = atom<TeacherLinkState>({ status: "idle", link: null });

const hasStorage = () => typeof localStorage !== "undefined";
const readSent = (): SentRecord | null => { if (!hasStorage()) return null; try { return parseSentRecord(localStorage.getItem(SENT_KEY)); } catch { return null; } };
const writeSent = (r: SentRecord) => { try { localStorage.setItem(SENT_KEY, JSON.stringify(r)); } catch { /* storage full: sessions are re-sent and de-duplicated by the server */ } };
export const readSentRecord = readSent;

const LIVE: StudentLink["status"][] = ["pending", "active", "paused"];

/** Remembers the link on this device so pages can show the nav badge and forward sessions without a request for every visitor. */
export function setTeacherLink(link: StudentLink | null): void {
    const live = link && LIVE.includes(link.status) ? link : null;
    $teacherLink.set({ status: "ready", link: live });
    if (!hasStorage()) return;
    try { live ? localStorage.setItem(LINK_KEY, JSON.stringify(live)) : localStorage.removeItem(LINK_KEY); } catch { /* ignore */ }
    if (!live) try { localStorage.removeItem(SENT_KEY); } catch { /* ignore */ }
}

/** Show the remembered link immediately (no network). Visitors who never linked a teacher never trigger a request. */
export function hydrateTeacherLink(): StudentLink | null {
    if ($teacherLink.get().status !== "idle" || !hasStorage()) return $teacherLink.get().link;
    let link: StudentLink | null = null;
    try { link = JSON.parse(localStorage.getItem(LINK_KEY) ?? "null"); } catch { link = null; }
    if (link) $teacherLink.set({ status: "ready", link });
    return link;
}

let loading: Promise<void> | null = null;
/** Fetch the current link from the server. Signed-out (401) means no link. */
export function loadTeacherLink(): Promise<void> {
    if (loading) return loading;
    if ($teacherLink.get().status === "idle") $teacherLink.set({ status: "loading", link: null });
    loading = (async () => {
        try { setTeacherLink((await studentApi.teacher()).link); }
        catch (e) {
            if (e instanceof TeacherApiError && e.status === 401) { setTeacherLink(null); $teacherLink.set({ status: "ready", link: null, signedOut: true }); }
            else if ($teacherLink.get().status === "loading") $teacherLink.set({ status: "ready", link: null });
        } finally { loading = null; }
    })();
    return loading;
}

/** Turn sharing on (with a backfill range) or off. Throws TeacherApiError on failure. */
export async function setSharing(enabled: boolean, range: BackfillRange = "none", from?: number): Promise<StudentLink> {
    const now = Date.now();
    const since = from ?? backfillSince(range, now);
    const { link } = await studentApi.share(enabled, enabled ? since : null);
    if (enabled) {
        const rec = recordFor(readSent(), link.linkId, now);
        writeSent({ ...rec, since });
    }
    setTeacherLink(link);
    if (enabled) void forwardSessions();
    return link;
}

/** Extend the range of what is sent (Send my history so far). */
export async function sendHistory(range: BackfillRange): Promise<void> {
    const link = $teacherLink.get().link;
    if (!canForward(link)) return;
    const now = Date.now();
    const rec = recordFor(readSent(), link.linkId, now);
    const since = backfillSince(range, now);
    writeSent({ ...rec, since: Math.min(rec.since, since) });
    await studentApi.share(true, since).then(r => setTeacherLink(r.link));
    await forwardSessions();
}

let forwarding: Promise<void> | null = null;
let again = false;
export type ForwardState = { sending: boolean; lastError: string | null };
export const $forwardState = atom<ForwardState>({ sending: false, lastError: null });

/** Send unsent sessions in batches of <= 200. Offline-safe: failures keep ids unsent and the next trigger retries. */
export function forwardSessions(): Promise<void> {
    if (forwarding) { again = true; return forwarding; }
    forwarding = (async () => {
        try { do { again = false; await forwardOnce(); } while (again); }
        finally { forwarding = null; }
    })();
    return forwarding;
}

async function forwardOnce(): Promise<void> {
    const link = $teacherLink.get().link;
    if (!canForward(link) || !hasStorage()) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    let rec = recordFor(readSent(), link.linkId, Date.now());
    const todo = batches(pendingSessions($history.get().sessions, rec));
    if (!todo.length) return;
    $forwardState.set({ sending: true, lastError: null });
    try {
        for (const batch of todo) {
            await studentApi.sendSessions(batch);
            rec = markSent(rec, batch);
            writeSent(rec);
        }
        $forwardState.set({ sending: false, lastError: null });
    } catch (e) {
        $forwardState.set({ sending: false, lastError: e instanceof Error ? e.message : "Could not send." });
        if (e instanceof TeacherApiError && (e.status === 403 || e.status === 402 || e.code === "paused")) void loadTeacherLink();
    }
}

/** Starts the forwarder: runs now and after new sessions, reconnects and tab focus. Returns a cleanup. */
export function startClassroomForwarder(): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => { if (canForward($teacherLink.get().link)) void forwardSessions(); };
    const soon = () => { clearTimeout(timer); timer = setTimeout(run, 2000); };
    const unsubHistory = $history.listen(soon);
    const unsubLink = $teacherLink.listen(soon);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    if (hydrateTeacherLink()) { void loadTeacherLink().then(run); }
    return () => { clearTimeout(timer); unsubHistory(); unsubLink(); window.removeEventListener("online", run); document.removeEventListener("visibilitychange", run); };
}
