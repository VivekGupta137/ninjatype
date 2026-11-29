import { useMemo } from "react";
import { Card } from "@heroui/react";
import { TrendingUp } from "lucide-react";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { echarts, type ECOption } from "@/lib/echarts";
import { useChartColors } from "@/hooks/useChartColors";

/** Class average WPM per day, last 30 days. */
export default function ClassChart({ data }: { data: { day: string; wpm: number }[] }) {
    const colors = useChartColors();
    const option = useMemo<ECOption>(() => ({
        animation: false,
        grid: { top: 20, right: 16, bottom: 28, left: 40 },
        textStyle: { fontFamily: "system-ui, sans-serif" },
        xAxis: { type: "category", data: data.map(d => d.day.slice(5)), boundaryGap: false, axisLabel: { color: colors.muted, fontSize: 10, hideOverlap: true }, axisTick: { show: false }, axisLine: { lineStyle: { color: colors.border } } },
        yAxis: { type: "value", min: 0, name: "WPM", nameTextStyle: { color: colors.muted, fontSize: 10 }, axisLabel: { color: colors.muted, fontSize: 10 }, splitNumber: 4, splitLine: { lineStyle: { color: colors.border, opacity: 0.4, type: "dashed" } } },
        tooltip: { trigger: "axis", confine: true, backgroundColor: colors.surface, borderColor: colors.border, textStyle: { color: colors.text, fontSize: 12 } },
        series: [{ type: "line", name: "Class avg WPM", data: data.map(d => d.wpm), smooth: 0.3, showSymbol: data.length <= 14, symbolSize: 5, lineStyle: { width: 2.5, color: colors.success }, itemStyle: { color: colors.success } }],
    }), [data, colors]);
    return (
        <Card className="tdb-card" aria-labelledby="tdb-chart-title">
            <Card.Header><div className="tdb-card-head"><TrendingUp size={16} aria-hidden="true" /><Card.Title id="tdb-chart-title">Class WPM, last 30 days</Card.Title></div></Card.Header>
            <Card.Content>
                {data.length >= 2 ? (
                    <div className="tdb-chart" role="img" aria-label={`Class average WPM per day. First ${data[0].wpm}, latest ${data[data.length - 1].wpm}.`}>
                        <ReactEChartsCore echarts={echarts} option={option} notMerge opts={{ renderer: "svg" }} style={{ width: "100%", height: "100%" }} />
                    </div>
                ) : <p className="tdb-note">The chart appears once your students have practised on two different days.</p>}
            </Card.Content>
        </Card>
    );
}
