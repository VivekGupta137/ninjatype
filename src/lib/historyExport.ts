import type { KeyMetric } from "./keypressStats";
import type { TypingSession } from "@/store/history";

export type HistoryExportFormat = "json" | "sessions-csv" | "keys-csv";

function csvCell(value: string | number | undefined) {
    if (value == null) return "";
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    // Imported or older session metadata (and literal keys such as + and =) is untrusted.
    const safe = /^(?:\s*[=+@-]|[\t\r\n])/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
}

function csv(columns: string[], rows: (string | number | undefined)[][]) {
    return [columns.join(","), ...rows.map(row => row.map(csvCell).join(","))].join("\r\n") + "\r\n";
}

export function historyExport(format: HistoryExportFormat, sessions: readonly TypingSession[], keys: Record<string, KeyMetric>) {
    if (format === "json") return {
        filename: "ninjatype-history.json", mime: "application/json",
        content: JSON.stringify({ version: 1, sessions, keyStats: keys }, null, 2),
    };
    if (format === "keys-csv") return {
        filename: "ninjatype-key-stats.csv", mime: "text/csv;charset=utf-8",
        content: csv(["key", "expected", "errors", "presses", "total_latency_ms"],
            Object.entries(keys).map(([key, m]) => [key, m.expected, m.errors, m.presses, m.totalLatencyMs])),
    };
    return {
        filename: "ninjatype-sessions.csv", mime: "text/csv;charset=utf-8",
        content: csv(["id", "completed_at_utc", "mode", "source", "wpm", "cpm", "accuracy_pct", "errors", "duration_seconds", "correct_wpm", "rhythm", "strict", "strict_failure"],
            sessions.map(s => {
                const completed = new Date(s.timestamp);
                return [s.id, Number.isFinite(completed.getTime()) ? completed.toISOString() : undefined,
                    s.mode, s.source, s.wpm, s.cpm, s.accuracy, s.errors, s.duration, s.correctWpm, s.rhythm, s.strictMode ? "yes" : undefined, s.strictFailure];
            })),
    };
}
