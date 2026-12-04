import { CardInfo } from "@/components/analytics/MetricCard";
import { useMemo, useState } from "react";
import { Card } from "@heroui/react";
import { TrendingUp } from "lucide-react";
import "@/styles/results.css";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { echarts, type ECOption } from "@/lib/echarts";
import { useChartColors } from "@/hooks/useChartColors";
import FilterTabs from "@/components/ui/FilterTabs";
import type { TypingSession } from "@/store/history";

const fade = (color: string, opacity: number) => {
    const parsed = echarts.color.parse(color);
    return parsed
        ? `rgba(${parsed[0]}, ${parsed[1]}, ${parsed[2]}, ${opacity})`
        : color;
};
const shortDate = (timestamp: number) =>
    new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" });

type Metric = "wpm" | "accuracy";
const METRICS = [
    { id: "wpm", label: "Speed" },
    { id: "accuracy", label: "Accuracy" },
] as const;

type Props = { sessions: TypingSession[]; mode: string };
const HistoryProgressChart = ({ sessions, mode }: Props) => {
    const colors = useChartColors();
    const [metric, setMetric] = useState<Metric>("wpm");
    const recent = useMemo(
        () =>
            sessions.filter(session => !session.strictFailure).sort((a, b) => a.timestamp - b.timestamp).slice(-50),
        [sessions],
    );
    const isSpeed = metric === "wpm";
    const unit = isSpeed ? " wpm" : "%";
    const color = isSpeed ? colors.success : colors.primary;
    const values = useMemo(() => recent.map(session => session[metric]), [recent, metric]);
    const summary = useMemo(() => {
        if (values.length < 2) return null;
        const average = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
        return { first: values[0], latest: values.at(-1)!, best: Math.max(...values), average };
    }, [values]);
    const option = useMemo<ECOption>(
        () => ({
            animation: false,
            grid: { top: 18, right: 12, bottom: 28, left: 40 },
            textStyle: { fontFamily: "system-ui, sans-serif" },
            xAxis: {
                type: "category",
                data: recent.map(session => shortDate(session.timestamp)),
                boundaryGap: false,
                axisLabel: { color: colors.muted, fontSize: 10, hideOverlap: true },
                axisTick: { show: false },
                axisLine: { lineStyle: { color: colors.border } },
            },
            yAxis: {
                type: "value",
                min: isSpeed ? 0 : (value: { min: number }) => Math.max(0, Math.floor((value.min - 5) / 5) * 5),
                max: isSpeed ? undefined : 100,
                axisLabel: { color: colors.muted, fontSize: 10 },
                splitNumber: 4,
                splitLine: {
                    lineStyle: {
                        color: colors.border,
                        opacity: 0.4,
                        type: "dashed",
                    },
                },
            },
            tooltip: {
                trigger: "axis",
                confine: true,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                textStyle: { color: colors.text, fontSize: 12 },
                axisPointer: { type: "line", lineStyle: { color: colors.border } },
                formatter: (params) => {
                    const list = Array.isArray(params) ? params : [params];
                    const session = recent[list[0]?.dataIndex ?? 0];
                    return session
                        ? `${new Date(session.timestamp).toLocaleString()}<br/><strong>${session.wpm} wpm · ${session.accuracy}% accuracy</strong><br/>${Number(session.duration.toFixed(1))}s · ${session.errors} errors`
                        : "";
                },
            },
            series: [
                {
                    type: "line",
                    name: isSpeed ? "Speed" : "Accuracy",
                    data: values,
                    smooth: 0.35,
                    smoothMonotone: "x",
                    showSymbol: recent.length <= 12,
                    symbolSize: 6,
                    lineStyle: {
                        width: 2.5,
                        color,
                        cap: "round",
                        join: "round",
                    },
                    itemStyle: { color },
                    emphasis: { focus: "none", scale: 1.6 },
                    markLine: summary ? {
                        silent: true,
                        symbol: "none",
                        lineStyle: { color: colors.muted, type: "dashed", width: 1, opacity: 0.7 },
                        label: { color: colors.muted, fontSize: 10, position: "insideEndTop", formatter: `avg ${summary.average}${unit}` },
                        data: [{ yAxis: summary.average }],
                    } : undefined,
                    areaStyle: {
                        color: {
                            type: "linear",
                            x: 0,
                            y: 0,
                            x2: 0,
                            y2: 1,
                            colorStops: [
                                { offset: 0, color: fade(color, 0.24) },
                                { offset: 0.6, color: fade(color, 0.05) },
                                { offset: 1, color: fade(color, 0) },
                            ],
                        },
                    },
                },
            ],
        }),
        [recent, values, colors, isSpeed, color, summary, unit],
    );
    const change = summary ? summary.latest - summary.first : 0;
    return (
        <Card className="history-progress" aria-labelledby="history-progress-title">
            <Card.Header>
                <div className="history-progress-heading">
                    <div>
                        <div className="res-card-head"><TrendingUp size={16} aria-hidden="true" /><Card.Title id="history-progress-title">Progress</Card.Title><CardInfo label="About the progress chart" title="Progress">Each point is one attempt, oldest on the left. Switch between speed and accuracy above the chart. The dashed line is your average for these attempts: points above it are better than usual. Look at the overall direction, not single dips.</CardInfo></div>
                        <Card.Description>
                            {recent.length
                                ? `${sessions.length > 50 ? "Latest " : ""}${recent.length} ${recent.length === 1 ? "attempt" : "attempts"} · ${mode === "all" ? "all modes" : mode}`
                                : "No matching attempts"}
                        </Card.Description>
                    </div>
                    <FilterTabs size="sm" aria-label="Progress chart metric" items={METRICS} selectedKey={metric} onSelectionChange={setMetric} />
                </div>
            </Card.Header>
            <Card.Content>
                {summary && (
                    <dl className="history-progress-summary">
                        <div><dt>First</dt><dd>{summary.first}<small>{unit}</small></dd></div>
                        <div><dt>Latest</dt><dd>{summary.latest}<small>{unit}</small></dd></div>
                        <div><dt>Best</dt><dd>{summary.best}<small>{unit}</small></dd></div>
                        <div>
                            <dt>Change</dt>
                            <dd data-trend={change > 0 ? "up" : change < 0 ? "down" : "flat"}>{change > 0 ? "+" : ""}{Math.round(change * 10) / 10}<small>{isSpeed ? " wpm" : " pts"}</small></dd>
                        </div>
                    </dl>
                )}
                {recent.length >= 2 ? (
                    <div
                        className="pace-canvas"
                        role="img"
                        aria-label={`${isSpeed ? "Speed" : "Accuracy"} across ${recent.length} attempts, oldest to newest. First ${recent[0][metric]}, latest ${recent.at(-1)![metric]}.`}
                    >
                        <ReactEChartsCore echarts={echarts} option={option} notMerge opts={{ renderer: "svg" }} style={{ width: "100%", height: "100%" }} />
                    </div>
                ) : (
                    <p className="analytics-empty">Complete two matching attempts to see your progress.</p>
                )}
            </Card.Content>
        </Card>
    );
};
export default HistoryProgressChart;
