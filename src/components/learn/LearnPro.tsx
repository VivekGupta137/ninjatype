import { useEffect, useMemo, useState } from "react";
import { useStore } from "@nanostores/react";
import { ArrowRight, CalendarClock, LineChart, PencilRuler, X } from "lucide-react";
import KeyLink from "@/components/ui/KeyLink";
import KeyButton from "@/components/ui/KeyButton";
import { ProBadge } from "@/components/ui/ProBadge";
import HistorySyncControl from "@/components/account/HistorySyncControl";
import Sparkline from "./Sparkline";
import { $account, refreshAccount } from "@/store/account";
import { $learnAttempts } from "@/store/learnAttempts";
import { fingerLevelFor, fingerNamesFor } from "@/lib/learnLocale";
import { dueLevels } from "@/lib/learn/review";
import { keyTrends, levelTrends, MIN_TREND_ATTEMPTS } from "@/lib/learn/progressStats";
import "@/styles/ui.css";

const DISMISS_KEY = "learn-pro-teaser-dismissed";
const levelLabel = (finger: Parameters<typeof fingerLevelFor>[1], level: number) => `${fingerNamesFor("en")[finger]} · level ${level}: ${fingerLevelFor("en", finger, level).name}`;
const signed = (n: number, unit = "") => `${n > 0 ? "+" : ""}${n}${unit}`;

function Teaser() {
    const [hidden, setHidden] = useState(true);
    useEffect(() => { try { setHidden(localStorage.getItem(DISMISS_KEY) === "1"); } catch { setHidden(false); } }, []);
    if (hidden) return null;
    return (
        <aside className="learn-pro learn-pro--teaser" aria-labelledby="learn-pro-teaser-title">
            <div>
                <h2 id="learn-pro-teaser-title"><ProBadge /> Coaching for your lessons</h2>
                <p>All lessons stay free. Pro adds progress over time, a review schedule for levels you have mastered, custom lessons, and syncing your lesson progress across devices.</p>
            </div>
            <div className="learn-pro-actions">
                <KeyLink variant="primary" size="sm" href="/pro/">See NinjaType Pro<ArrowRight size={14} aria-hidden="true" /></KeyLink>
                <KeyButton isIconOnly variant="ghost" size="sm" aria-label="Dismiss" onPress={() => { try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* storage unavailable */ } setHidden(true); }}><X size={14} aria-hidden="true" /></KeyButton>
            </div>
        </aside>
    );
}

function DueToday() {
    const attempts = useStore($learnAttempts);
    const due = useMemo(() => dueLevels(attempts), [attempts]);
    return (
        <section className="learn-pro-card" aria-labelledby="learn-due-title">
            <h3 id="learn-due-title"><CalendarClock size={16} aria-hidden="true" /> Due for review</h3>
            {due.length ? (
                <ul className="learn-due-list">
                    {due.map(item => (
                        <li key={`${item.finger}-${item.level}`}>
                            <span><strong>{levelLabel(item.finger, item.level)}</strong><small>{item.overdueDays > 0 ? `${item.overdueDays} ${item.overdueDays === 1 ? "day" : "days"} overdue` : "Due today"} · {item.checks} {item.checks === 1 ? "check" : "checks"} passed</small></span>
                            <KeyLink size="sm" href={`/learn/fingers/${item.finger}/?level=${item.level}`}>Review<ArrowRight size={13} aria-hidden="true" /></KeyLink>
                        </li>
                    ))}
                </ul>
            ) : <p className="learn-pro-note">Nothing due. Levels you master come back after 1, 3, 7 and 21 days so the keys stay with you.</p>}
        </section>
    );
}

function Progress() {
    const attempts = useStore($learnAttempts);
    const trends = useMemo(() => levelTrends(attempts), [attempts]);
    return (
        <section className="learn-pro-card" aria-labelledby="learn-trend-title">
            <h3 id="learn-trend-title"><LineChart size={16} aria-hidden="true" /> Progress over time</h3>
            {trends.length ? (
                <ul className="learn-trend-list">
                    {trends.map(trend => {
                        const keys = keyTrends(attempts, trend.finger, trend.level).filter(k => k.direction !== "steady").slice(0, 4);
                        return (
                            <li key={`${trend.finger}-${trend.level}`}>
                                <div className="learn-trend-row">
                                    <span><strong>{levelLabel(trend.finger as never, trend.level)}</strong><small>{trend.attempts} drills · first {trend.early.wpm} to latest {trend.recent.wpm} wpm, accuracy {trend.early.accuracy}% to {trend.recent.accuracy}%</small></span>
                                    <span className="learn-trend-delta" data-up={trend.deltaWpm > 0}>{signed(trend.deltaWpm)} wpm</span>
                                    <Sparkline values={trend.series.map(point => point.wpm)} label={`Speed across ${trend.attempts} drills`} />
                                </div>
                                {keys.length > 0 && <p className="learn-trend-keys">{keys.map(k => <span key={k.key}><kbd className="analytics-key">{k.key}</kbd> {k.direction === "faster" ? `${Math.abs(k.deltaLatency)} ms faster` : `${k.deltaLatency} ms slower`}</span>)}</p>}
                            </li>
                        );
                    })}
                </ul>
            ) : <p className="learn-pro-note">Finish {MIN_TREND_ATTEMPTS} drills on a level to see your trend. {attempts.length ? `${attempts.length} saved on this device so far.` : "Your drills are saved on this device automatically."}</p>}
        </section>
    );
}

/** Pro layer on the English /learn/ hub. Lessons themselves never depend on it. */
export default function LearnPro() {
    const account = useStore($account);
    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    if (account.status === "loading" || account.status === "error") return null;
    if (account.status !== "in" || !account.pro) return <Teaser />;
    return (
        <section className="learn-pro" aria-labelledby="learn-pro-title">
            <div className="learn-section-heading"><h2 id="learn-pro-title">Your coaching <ProBadge /></h2><span>Built from the drills saved on this device.</span></div>
            <div className="learn-pro-grid"><DueToday /><Progress /></div>
            <div className="learn-pro-footer">
                <KeyLink size="sm" href="/learn/custom/"><PencilRuler size={14} aria-hidden="true" /> Custom lesson</KeyLink>
                <KeyLink size="sm" variant="ghost" href="/training/#from-lessons">Fix my keys</KeyLink>
                <span className="learn-pro-sync"><span>Sync lesson progress across devices</span><HistorySyncControl /></span>
            </div>
        </section>
    );
}
