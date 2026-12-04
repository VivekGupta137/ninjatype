import { FREE_WIDEST_RANGE, TIME_RANGES } from "@/constants/history";
import type { TimeRange } from "@/store/history";
import { ProBadge } from "@/components/ui/ProBadge";
import { SelectField } from "@/components/ui/Fields";
import { CalendarDays } from "lucide-react";

/** Dropdown wording: "Last 14 days", "Last year", "All time". */
export function periodLabel(range: TimeRange): string {
    if (range === "all") return "All time";
    if (range === "1day") return "Last 24 hours";
    if (range === "1year") return "Last year";
    return `Last ${TIME_RANGES[range].label}`;
}

/**
 * Period dropdown. Free accounts (`limited`) keep 2 weeks of history: "Last 14 days" is their widest period ("All time" is
 * not offered) and the longer ranges carry a ★ PRO pill; picking one calls `onLockedSelect` instead of filtering.
 */
export default function HistoryFilters({ currentFilter, onFilterChange, onLockedSelect, limited = false, hideLabel = false, className = "history-period-select" }: {
    currentFilter: TimeRange;
    onFilterChange: (filter: TimeRange) => void;
    onLockedSelect?: (filter: TimeRange) => void;
    limited?: boolean;
    hideLabel?: boolean;
    className?: string;
}) {
    // Free accounts see their 2-week window first, then the Pro ranges; "All time" would equal "Last 14 days".
    const ranges = (Object.keys(TIME_RANGES) as TimeRange[]).filter(range => !(limited && range === "all")).sort((a, b) => (limited ? Number(TIME_RANGES[a].pro) - Number(TIME_RANGES[b].pro) : 0));
    const options = ranges.map(range => {
        const { pro } = TIME_RANGES[range];
        const label = periodLabel(range);
        const locked = limited && pro;
        return { id: range, label, end: locked ? <ProBadge /> : undefined, textValue: locked ? `${label} (Pro)` : label };
    });
    const selectedKey = limited && (TIME_RANGES[currentFilter].pro || currentFilter === "all") ? FREE_WIDEST_RANGE : currentFilter;
    const select = (range: TimeRange) => {
        if (limited && TIME_RANGES[range].pro) onLockedSelect?.(range);
        else onFilterChange(range);
    };
    return <SelectField className={className} label="Period" hideLabel={hideLabel} startIcon={<><CalendarDays /><span className="history-period-prefix">Period</span></>} value={selectedKey} onChange={range => select(range as TimeRange)} options={options} />;
}
