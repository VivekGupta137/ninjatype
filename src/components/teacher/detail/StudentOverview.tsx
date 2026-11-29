import { Card, Chip } from "@heroui/react";
import { Clock, Flame, Gauge, ListChecks, Target, Trophy } from "lucide-react";
import { MetricCard } from "@/components/analytics/ResultOverview";
import type { TypingSession } from "@/lib/teacher/types";
import { studentOverviewStats, newestFirst } from "./studentStats";
import "@/styles/results.css";

const when = (ts: number) => new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function StudentOverview({ sessions }: { sessions: TypingSession[] }) {
    const stats = studentOverviewStats(sessions);
    const recent = newestFirst(sessions).slice(0, 8);
    const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
    return (
        <div className="tdt-overview">
            <section className="history-overview" aria-label="Student overview">
                <div className="history-headline">
                    <Card className="res-stat res-stat--lg" data-tone="success"><Card.Content>
                        <span className="res-stat-label"><Gauge size={16} aria-hidden="true" />Average WPM</span>
                        <span className="res-stat-value">{stats.attempts ? stats.avgWpm : "—"}</span>
                    </Card.Content></Card>
                    <Card className="res-stat res-stat--lg" data-tone="primary"><Card.Content>
                        <span className="res-stat-label"><Target size={16} aria-hidden="true" />Average accuracy</span>
                        <span className="res-stat-value">{stats.attempts ? <>{stats.avgAccuracy}<small>%</small></> : "—"}</span>
                    </Card.Content></Card>
                </div>
                <div className="res-details">
                    <MetricCard icon={<ListChecks size={16} />} label="Attempts" value={stats.attempts} />
                    <MetricCard icon={<Clock size={16} />} label="Time practiced" value={stats.timePracticed} />
                    <MetricCard icon={<Trophy size={16} />} label="All-time best" value={stats.bestWpm || "—"} unit="wpm" />
                    <MetricCard icon={<Flame size={16} />} label="Current streak" value={days(stats.currentStreak)} chip={<Chip size="sm" variant="soft"><Chip.Label>Best {days(stats.bestStreak)}</Chip.Label></Chip>} />
                </div>
            </section>
            <Card aria-labelledby="tdt-recent-heading">
                <Card.Header><div className="res-card-head"><ListChecks size={16} aria-hidden="true" /><Card.Title id="tdt-recent-heading">Recent sessions</Card.Title></div></Card.Header>
                <Card.Content>
                    {recent.length === 0 ? <p className="tdt-note">No shared sessions yet.</p> : (
                        <ul className="tdt-recent">
                            {recent.map(s => (
                                <li key={s.id || s.timestamp}>
                                    <span className="tdt-recent-when">{when(s.timestamp)}</span>
                                    <span className="tdt-recent-mode">{s.mode}</span>
                                    <strong>{s.wpm} <small>WPM</small></strong>
                                    <span>{s.accuracy}%</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card.Content>
            </Card>
        </div>
    );
}
