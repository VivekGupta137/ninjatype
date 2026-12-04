import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { TIME_RANGES } from "@/constants/history";
import type { TimeRange } from "@/store/history";
import "@/styles/ui.css";

export default function HistoryFilters({ currentFilter, onFilterChange, limited = false }: {
    currentFilter: TimeRange;
    onFilterChange: (filter: TimeRange) => void;
    limited?: boolean;
}) {
    return <ToggleButtonGroup className="key-group history-filters" aria-label="Filter history by time range"
        selectionMode="single" disallowEmptySelection
        selectedKeys={new Set([limited && TIME_RANGES[currentFilter].pro ? "all" : currentFilter])}
        onSelectionChange={keys => { const range = Array.from(keys)[0] as TimeRange | undefined; if (range) onFilterChange(range); }}>
        {(Object.keys(TIME_RANGES) as TimeRange[]).filter(range => !limited || !TIME_RANGES[range].pro).map(range =>
            <ToggleButton key={range} id={range} className="key-btn key-btn--ghost">
                {limited && range === "all" ? "4 weeks" : TIME_RANGES[range].label}
            </ToggleButton>)}
    </ToggleButtonGroup>;
}
