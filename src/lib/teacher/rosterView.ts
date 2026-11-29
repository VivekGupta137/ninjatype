import type { RosterEntry } from "./types";

const DAY = 86_400_000;

export type RosterStatusKey = "pending" | "paused" | "not-sharing" | "waiting" | "today" | "week" | "inactive";
export interface RosterStatus { key: RosterStatusKey; label: string; color: "default" | "success" | "warning" | "danger" | "accent" }

const STATUS_META: Record<RosterStatusKey, RosterStatus> = {
    pending: { key: "pending", label: "Pending", color: "accent" },
    paused: { key: "paused", label: "Paused", color: "warning" },
    "not-sharing": { key: "not-sharing", label: "Not sharing", color: "default" },
    waiting: { key: "waiting", label: "Waiting", color: "default" },
    today: { key: "today", label: "Active today", color: "success" },
    week: { key: "week", label: "Active this week", color: "accent" },
    inactive: { key: "inactive", label: "Inactive 7d+", color: "warning" },
};

const startOfDay = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Status chip for a roster row. Order matters: link state beats sharing state beats practice recency. */
export function rosterStatus(s: Pick<RosterEntry, "status" | "shareEnabled" | "lastSessionAt">, now = Date.now()): RosterStatus {
    if (s.status === "pending") return STATUS_META.pending;
    if (s.status === "paused") return STATUS_META.paused;
    if (!s.shareEnabled) return STATUS_META["not-sharing"];
    if (s.lastSessionAt == null) return STATUS_META.waiting;
    if (s.lastSessionAt >= startOfDay(now)) return STATUS_META.today;
    if (now - s.lastSessionAt < 7 * DAY) return STATUS_META.week;
    return STATUS_META.inactive;
}

export interface TrendLabel { arrow: "▲" | "▼" | "▬" | "–"; text: string; tone: "success" | "danger" | "default" }

/** Trend with an arrow AND words, so direction is never color-only. */
export function trendLabel(pct: number | null): TrendLabel {
    if (pct == null) return { arrow: "–", text: "Not enough data", tone: "default" };
    const r = Math.round(pct);
    if (r > 0) return { arrow: "▲", text: `Up ${r}%`, tone: "success" };
    if (r < 0) return { arrow: "▼", text: `Down ${Math.abs(r)}%`, tone: "danger" };
    return { arrow: "▬", text: "Steady", tone: "default" };
}

/** Human "last practice" text. */
export function lastPracticeLabel(ts: number | null, now = Date.now()): string {
    if (ts == null) return "Never";
    if (ts >= startOfDay(now)) return "Today";
    const days = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
    if (days === 1) return "Yesterday";
    if (days < 30) return `${days} days ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export type SortKey = "name" | "group" | "last" | "sessions" | "avgWpm" | "bestWpm" | "accuracy" | "trend";
export type SortDir = "asc" | "desc";

const sortValue = (s: RosterEntry, key: SortKey): string | number | null => {
    switch (key) {
        case "name": return s.displayName.toLowerCase();
        case "group": return s.groupLabel?.toLowerCase() ?? null;
        case "last": return s.lastSessionAt;
        case "sessions": return s.sessions7d;
        case "avgWpm": return s.avgWpm;
        case "bestWpm": return s.bestWpm;
        case "accuracy": return s.avgAccuracy;
        case "trend": return s.trendPct;
    }
};

/** Stable sort; missing values always sink to the bottom regardless of direction. */
export function sortRoster(rows: RosterEntry[], key: SortKey, dir: SortDir): RosterEntry[] {
    const sign = dir === "asc" ? 1 : -1;
    return rows.map((r, i) => ({ r, i })).sort((a, b) => {
        const va = sortValue(a.r, key), vb = sortValue(b.r, key);
        if (va == null && vb == null) return a.i - b.i;
        if (va == null) return 1;
        if (vb == null) return -1;
        const c = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
        return c * sign || a.i - b.i;
    }).map(x => x.r);
}

export const UNGROUPED = "__none__";

/** Distinct group labels, sorted. */
export const rosterGroups = (rows: RosterEntry[]): string[] =>
    [...new Set(rows.map(r => r.groupLabel).filter((g): g is string => !!g))].sort((a, b) => a.localeCompare(b));

/** Filter by group (UNGROUPED = no group, null = all) and a case-insensitive name/nickname/group search. */
export function filterRoster(rows: RosterEntry[], opts: { group: string | null; query: string }): RosterEntry[] {
    const q = opts.query.trim().toLowerCase();
    return rows.filter(r => {
        if (opts.group === UNGROUPED ? !!r.groupLabel : opts.group != null && r.groupLabel !== opts.group) return false;
        if (!q) return true;
        return [r.displayName, r.nickname, r.groupLabel].some(v => v?.toLowerCase().includes(q));
    });
}

/** Percentage of the plan used, clamped 0-100. */
export const usagePercent = (used: number, limit: number): number => limit <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((used / limit) * 100)));

/** Percent saved by paying yearly instead of 12 monthly payments. */
export const yearlySavingsPercent = (monthly: number, yearly: number): number => Math.round((1 - yearly / (monthly * 12)) * 100);
