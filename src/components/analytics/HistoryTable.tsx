import { useEffect, useMemo, useState } from "react";
import { Chip, ListBox, Select } from "@heroui/react";
import FilterTabs from "@/components/ui/FilterTabs";
import KeyButton from "@/components/ui/KeyButton";
import type { TypingSession } from "@/store/history";
import ShareResultButton from "@/components/share/ShareResultButton";
import { practiceShareSnapshot } from "@/lib/shareSession";
import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    type SortingState,
    useReactTable,
} from "@tanstack/react-table";
import {
    ArrowDown,
    ArrowRight,
    ArrowUp,
    ArrowUpDown,
    ChevronsLeft,
    ChevronsRight,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

type HistoryTableProps = {
    sessions: TypingSession[];
    /** Reset the page’s time and mode filters when no attempts match. */
    onResetFilters?: () => void;
    /** Label of the empty-state key that calls `onResetFilters`. */
    resetLabel?: string;
    /** Hide the per-row share button (sessions that belong to someone else). */
    hideShare?: boolean;
    /** Cap the table to the N most recent attempts and hide pagination / page-size controls. */
    maxRows?: number;
};

const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    const timeStr = date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    });

    if (isToday) return `Today, ${timeStr}`;

    const dateStr = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        ...(date.getFullYear() !== now.getFullYear()
            ? { year: "numeric" as const }
            : {}),
    });
    return `${dateStr}, ${timeStr}`;
};

const formatDuration = (seconds: number): string => {
    const rounded = Number(seconds.toFixed(1));
    if (rounded < 60) return `${rounded}s`;
    const mins = Math.floor(rounded / 60);
    const secs = Number((rounded % 60).toFixed(1));
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

const formatMode = (mode: string) => {
    if (mode === "time") return "Time";
    if (mode === "words") return "Words";
    if (mode === "quotes") return "Quotes";
    if (mode === "passages") return "Passages";
    if (mode === "custom") return "My material";
    return mode;
};

const columnHelper = createColumnHelper<TypingSession>();

const HistoryTable = ({ sessions, onResetFilters, resetLabel = "Reset filters", hideShare = false, maxRows }: HistoryTableProps) => {
    const [sorting, setSorting] = useState<SortingState>([
        { id: "timestamp", desc: true },
    ]);
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });
    const isCapped = maxRows != null;

    const visibleSessions = useMemo(
        () =>
            isCapped
                ? [...sessions].sort((a, b) => b.timestamp - a.timestamp).slice(0, maxRows)
                : sessions,
        [sessions, isCapped, maxRows],
    );

    const [compact, setCompact] = useState(false);
    useEffect(() => {
        const media = window.matchMedia("(max-width: 800px)");
        const update = () => setCompact(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);

    const bestWpm = useMemo(
        () => (visibleSessions.length ? Math.max(...visibleSessions.map((s) => s.wpm)) : 0),
        [visibleSessions],
    );

    const columns = useMemo(
        () => [
            columnHelper.accessor("timestamp", {
                header: "Date",
                cell: (info) => (
                    <time
                        className="history-datetime"
                        dateTime={new Date(info.getValue()).toISOString()}
                    >
                        {formatDate(info.getValue())}
                    </time>
                ),
                sortingFn: "basic",
            }),
            columnHelper.accessor("mode", {
                header: "Mode",
                cell: (info) => (
                    <Chip size="sm" variant="soft" color={info.getValue() === "time" ? "accent" : "default"}>
                        <Chip.Label>{formatMode(info.getValue())}</Chip.Label>
                    </Chip>
                ),
            }),
            columnHelper.accessor("wpm", {
                header: "WPM",
                cell: (info) => {
                    const wpm = info.getValue();
                    if (info.row.original.strictFailure) return <Chip size="sm" variant="soft" color="warning"><Chip.Label>Challenge ended</Chip.Label></Chip>;
                    const isBest = wpm === bestWpm && bestWpm > 0;
                    return (
                        <span
                            className={`history-metric history-wpm ${isBest ? " is-best" : ""}`}
                            title={
                                isBest ? "Best WPM in this range" : undefined
                            }
                        >
                            {wpm}
                            {isBest && (
                                <Chip size="sm" variant="soft" color="success" className="history-best-chip"><Chip.Label>best</Chip.Label></Chip>
                            )}
                        </span>
                    );
                },
            }),
            columnHelper.accessor("correctWpm", {
                header: "Correct WPM",
                cell: (info) => (
                    <span className="history-metric">
                        {info.getValue() ?? "—"}
                    </span>
                ),
                sortUndefined: "last",
            }),
            columnHelper.accessor("cpm", {
                header: "CPM",
                cell: (info) => (
                    <span className="history-metric history-cpm">
                        {info.getValue()}
                    </span>
                ),
            }),
            columnHelper.accessor("accuracy", {
                header: "Accuracy",
                cell: (info) => {
                    const accuracy = info.getValue();
                    return (
                        <Chip size="sm" variant="soft" color={accuracy >= 98 ? "success" : accuracy >= 94 ? "default" : "warning"}>
                            <Chip.Label>{accuracy}%</Chip.Label>
                        </Chip>
                    );
                },
            }),
            columnHelper.accessor("errors", {
                header: "Errors",
                cell: (info) => {
                    const errors = info.getValue();
                    return (
                        <span
                            className={`history-metric history-errors${errors > 0 ? " has-errors" : ""}`}
                        >
                            {errors}
                        </span>
                    );
                },
            }),
            columnHelper.accessor("duration", {
                header: "Time",
                cell: (info) => (
                    <span className="history-duration">
                        {formatDuration(info.getValue())}
                    </span>
                ),
            }),
            ...(hideShare ? [] : [columnHelper.display({
                id: "share",
                header: "Share",
                enableSorting: false,
                cell: ({ row }) => row.original.strictFailure ? null : <ShareResultButton
                    result={practiceShareSnapshot(row.original)}
                    accessibleLabel={`Share attempt: ${row.original.wpm} WPM from ${formatDate(row.original.timestamp)}`}
                />,
            })]),
        ],
        [bestWpm, hideShare],
    );

    const effectivePagination = isCapped ? { pageIndex: 0, pageSize: maxRows } : pagination;

    const table = useReactTable({
        data: visibleSessions,
        columns,
        state: { sorting, pagination: effectivePagination },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getRowId: (row) => row.id || String(row.timestamp),
    });

    useEffect(() => {
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, [sessions]);

    if (sessions.length === 0)
        return (
            <div className="history-empty-state">
                <h3>No attempts match these filters</h3>
                <p>Choose a different period or test mode.</p>
                {onResetFilters && (
                    <KeyButton variant="primary" onPress={onResetFilters}>
                        {resetLabel}<ArrowRight size={14} aria-hidden="true" />
                    </KeyButton>
                )}
            </div>
        );

    const pageCount = table.getPageCount();
    const { pageIndex, pageSize } = table.getState().pagination;
    const sortedRows = table.getSortedRowModel().rows;
    const from = pageIndex * pageSize + 1;
    const to = Math.min((pageIndex + 1) * pageSize, sortedRows.length);

    const pageRows = table.getRowModel().rows;
    const sortOptions = [
        { value: "timestamp:desc", label: "Newest first" },
        { value: "timestamp:asc", label: "Oldest first" },
        { value: "wpm:desc", label: "Fastest first" },
        { value: "accuracy:desc", label: "Most accurate" },
        { value: "errors:asc", label: "Fewest errors" },
        { value: "duration:desc", label: "Longest first" },
    ];
    const sortValue = `${sorting[0]?.id}:${sorting[0]?.desc ? "desc" : "asc"}`;

    return (
        <div className="history-datatable">
            <div className="history-datatable-toolbar">
                <span className="history-result-count" aria-live="polite">
                    {isCapped
                        ? sessions.length > maxRows
                            ? `Recent ${visibleSessions.length} of ${sessions.length}`
                            : `${visibleSessions.length} ${visibleSessions.length === 1 ? "attempt" : "attempts"}`
                        : `${from}–${to} of ${sessions.length}`}
                </span>
                <div className="history-table-options">
                    <Select
                        className="history-mobile-sort"
                        aria-label="Sort attempts"
                        selectedKey={sortValue}
                        onSelectionChange={(key) => {
                            const [id, direction] = String(key).split(":");
                            setSorting([{ id, desc: direction === "desc" }]);
                        }}
                    >
                        <Select.Trigger>
                            <Select.Value />
                            <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                            <ListBox>
                                {[
                                    ...(sortOptions.some((option) => option.value === sortValue) ? [] : [{ value: sortValue, label: "Custom sort" }]),
                                    ...sortOptions,
                                ].map((option) => (
                                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                                        {option.label}
                                        <ListBox.ItemIndicator />
                                    </ListBox.Item>
                                ))}
                            </ListBox>
                        </Select.Popover>
                    </Select>
                    {!isCapped && (
                        <div className="history-page-size"><span>Rows</span>
                            <FilterTabs size="sm" aria-label="Rows per page" items={[10, 25, 50].map(size => ({ id: String(size), label: String(size) }))} selectedKey={String(pageSize)} onSelectionChange={v => table.setPageSize(Number(v))} />
                        </div>
                    )}
                </div>
            </div>

            <div className="history-table-container">
                <table className="history-table">
                    <caption className="sr-only">
                        Typing attempts. Select a column heading to sort.
                    </caption>
                    <thead>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map((header) => {
                                    const sorted = header.column.getIsSorted();
                                    const canSort = header.column.getCanSort();
                                    return (
                                        <th
                                            key={header.id}
                                            scope="col"
                                            aria-sort={
                                                sorted === "asc"
                                                    ? "ascending"
                                                    : sorted === "desc"
                                                      ? "descending"
                                                      : "none"
                                            }
                                        >
                                            {header.isPlaceholder ? null : !canSort ? (
                                                <span className="history-th-label">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className={`history-th-btn${canSort ? " is-sortable" : ""}${sorted ? " is-sorted" : ""}`}
                                                    onClick={header.column.getToggleSortingHandler()}
                                                    disabled={!canSort}
                                                    tabIndex={compact ? -1 : 0}
                                                >
                                                    <span>
                                                        {flexRender(
                                                            header.column
                                                                .columnDef
                                                                .header,
                                                            header.getContext(),
                                                        )}
                                                    </span>
                                                    {canSort && (
                                                        <span
                                                            className="history-sort-icon"
                                                            aria-hidden="true"
                                                        >
                                                            {sorted ===
                                                            "asc" ? (
                                                                <ArrowUp
                                                                    size={14}
                                                                />
                                                            ) : sorted ===
                                                              "desc" ? (
                                                                <ArrowDown
                                                                    size={14}
                                                                />
                                                            ) : (
                                                                <ArrowUpDown
                                                                    size={14}
                                                                />
                                                            )}
                                                        </span>
                                                    )}
                                                </button>
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                        ))}
                    </thead>
                    <tbody>
                        {pageRows.map((row) => {
                            const isBest =
                                row.original.wpm === bestWpm && bestWpm > 0;
                            return (
                                <tr
                                    key={row.id}
                                    className={`history-row${isBest ? " is-best-row" : ""}`}
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <td
                                            key={cell.id}
                                            data-column={cell.column.id}
                                            data-label={String(
                                                cell.column.columnDef.header ??
                                                    "",
                                            )}
                                        >
                                            {flexRender(
                                                cell.column.columnDef.cell,
                                                cell.getContext(),
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {!isCapped && (
                <div className="history-pagination">
                    <KeyButton isIconOnly variant="ghost" size="sm" onPress={() => table.setPageIndex(0)} isDisabled={!table.getCanPreviousPage()} aria-label="First page"><ChevronsLeft size={16} /></KeyButton>
                    <KeyButton isIconOnly variant="ghost" size="sm" onPress={() => table.previousPage()} isDisabled={!table.getCanPreviousPage()} aria-label="Previous page"><ChevronLeft size={16} /></KeyButton>
                    <Chip size="sm" variant="soft" className="history-page-status"><Chip.Label>Page <strong>{pageIndex + 1}</strong> of <strong>{Math.max(pageCount, 1)}</strong></Chip.Label></Chip>
                    <KeyButton isIconOnly variant="ghost" size="sm" onPress={() => table.nextPage()} isDisabled={!table.getCanNextPage()} aria-label="Next page"><ChevronRight size={16} /></KeyButton>
                    <KeyButton isIconOnly variant="ghost" size="sm" onPress={() => table.setPageIndex(pageCount - 1)} isDisabled={!table.getCanNextPage()} aria-label="Last page"><ChevronsRight size={16} /></KeyButton>
                </div>
            )}
        </div>
    );
};

export default HistoryTable;
