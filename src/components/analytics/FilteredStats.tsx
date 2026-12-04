import { Card, Chip } from "@heroui/react";
import { Clock, Gauge, ListChecks, Minus, Target, TrendingDown, TrendingUp, Trophy, Zap } from "lucide-react";
import { CardInfo, MetricCard } from "./MetricCard";
import type { HistoryTrend } from "@/lib/historyTrend";
import "@/styles/results.css";

type Props = {
    sessionsCount: number;
    avgWpm: number;
    totalTime: string;
    avgAccuracy: number;
    bestWpm: number;
    todaysBest: number;
    /** Latest attempts against the ones before them; omitted when there are too few. */
    trend?: HistoryTrend | null;
};

/** Up/down chip for a headline metric. Text carries the meaning; colour only reinforces it. */
function TrendChip({ delta, unit, window }: { delta: number; unit: string; window: number }) {
    const up = delta > 0;
    const flat = delta === 0;
    const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
    const value = `${up ? "+" : ""}${delta}${unit}`;
    return (
        <span className="history-trend">
            <Chip size="sm" variant="soft" color={flat ? "default" : up ? "success" : "warning"}>
                <Icon size={12} aria-hidden="true" />
                <Chip.Label>{flat ? "Steady" : value}</Chip.Label>
            </Chip>
            <span className="history-trend-note">last {window} vs previous {window}</span>
        </span>
    );
}

const FilteredStats = ({ sessionsCount, avgWpm, totalTime, avgAccuracy, bestWpm, todaysBest, trend }: Props) => (
    <section className="history-overview" aria-label="Typing overview">
        <div className="history-headline">
            <Card className="res-stat res-stat--lg history-headline-card" data-tone="success">
                <Card.Content>
                    <span className="res-stat-label"><Gauge size={16} aria-hidden="true" />Average speed<CardInfo label="About average speed" title="Average speed">Your mean typing speed in words per minute (wpm) over the attempts in the selected period and mode. One word = 5 characters. The chip compares your latest attempts with the ones before them: green means you are getting faster.</CardInfo></span>
                    <span className="res-stat-value">{sessionsCount ? avgWpm : "—"}<small> wpm</small></span>
                    {trend && <TrendChip delta={trend.wpmDelta} unit=" wpm" window={trend.window} />}
                </Card.Content>
            </Card>
            <Card className="res-stat res-stat--lg history-headline-card" data-tone="primary">
                <Card.Content>
                    <span className="res-stat-label"><Target size={16} aria-hidden="true" />Average accuracy<CardInfo label="About average accuracy" title="Average accuracy">The share of keystrokes you typed correctly, averaged over the filtered attempts. Aim for 95% or more: accuracy first, speed follows. The chip shows the change in percentage points against your previous attempts.</CardInfo></span>
                    <span className="res-stat-value">{sessionsCount ? <>{avgAccuracy}<small>%</small></> : "—"}</span>
                    {trend && <TrendChip delta={trend.accuracyDelta} unit=" pts" window={trend.window} />}
                </Card.Content>
            </Card>
        </div>
        <div className="res-details">
            <MetricCard icon={<ListChecks size={16} />} label="Attempts" value={sessionsCount} info="How many tests you finished in the selected period and mode. More short, regular attempts beat a few long ones." />
            <MetricCard icon={<Clock size={16} />} label="Time practiced" value={totalTime} info="Total typing time across the filtered attempts. 10–15 minutes a day is enough to see steady progress." />
            <MetricCard icon={<Trophy size={16} />} label="All-time best" value={bestWpm || "—"} unit={bestWpm ? "wpm" : undefined} info="Your fastest single attempt in any mode. The period and mode filters don’t change it, so it is the mark to beat." />
            <MetricCard icon={<Zap size={16} />} label="Today’s best" value={todaysBest || "—"} unit={todaysBest ? "wpm" : undefined} info="Your fastest attempt since midnight. Compare it with your average: close to it means a consistent day." />
        </div>
    </section>
);
export default FilteredStats;
