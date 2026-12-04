import { expect, test } from "bun:test";
import { historyExport } from "./historyExport";

const sessions = [{ id: "@unsafe", timestamp: 0, mode: "time", source: 'A, "quote"\nline', wpm: 100, cpm: 500, accuracy: 99, errors: 1, duration: 30 }];
const keys = { "=": { expected: 2, errors: 1, presses: 2, totalLatencyMs: 410 } };

test("sessions CSV has UTC dates, escapes text and neutralizes formulas", () => {
    const { content } = historyExport("sessions-csv", sessions, keys);
    expect(content).toContain('"\'@unsafe","1970-01-01T00:00:00.000Z","time","A, ""quote""\nline",100,500,99,1,30,,,,\r\n');
    expect(historyExport("sessions-csv", [{ ...sessions[0], id: "s", strictMode: true, strictFailure: "error" as const }], {}).content).toContain(',"yes","error"\r\n');
    for (const source of ["=1", "+1", "-1", "@a", "  =1", "\tfoo"]) {
        expect(historyExport("sessions-csv", [{ ...sessions[0], source }], {}).content).toContain('"\'' + source + '"');
    }
});

test("key CSV treats special characters as text; JSON round-trips unmodified data", () => {
    expect(historyExport("keys-csv", sessions, keys).content).toContain('"\'=",2,1,2,410\r\n');
    expect(JSON.parse(historyExport("json", sessions, keys).content)).toEqual({ version: 1, sessions, keyStats: keys });
});
