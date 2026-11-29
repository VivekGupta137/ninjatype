import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import FilteredStats from "./FilteredStats";
import HistoryTable from "./HistoryTable";
import { calculateAvgAccuracy, calculateAvgWpm } from "@/store/history";
import type { TypingSession } from "@/store/history";

const sessions: TypingSession[] = [
    { id: "a", timestamp: Date.now() - 1000, wpm: 70, cpm: 350, accuracy: 97, errors: 1, duration: 30, mode: "time" },
    { id: "b", timestamp: Date.now() - 5000, wpm: 50, cpm: 250, accuracy: 93, errors: 3, duration: 30, mode: "words" },
];

test("FilteredStats renders injected-session numbers", () => {
    const html = renderToStaticMarkup(<FilteredStats sessionsCount={2} avgWpm={calculateAvgWpm(sessions)} avgAccuracy={calculateAvgAccuracy(sessions)} totalTime="1m" bestWpm={70} todaysBest={70} />);
    expect(html).toContain(">60<");
    expect(html).toContain("All-time best");
});

test("HistoryTable shows the share column by default and hides it for foreign sessions", () => {
    expect(renderToStaticMarkup(<HistoryTable sessions={sessions} />)).toContain("Share");
    expect(renderToStaticMarkup(<HistoryTable sessions={sessions} hideShare />)).not.toContain("Share");
});
