import { useMemo, useState } from "react";
import { Card, Checkbox, Chip, Input, Label, ListBox, Select, TextField } from "@heroui/react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import { UNGROUPED, filterRoster, lastPracticeLabel, rosterGroups, rosterStatus, sortRoster, trendLabel, type SortDir, type SortKey } from "@/lib/teacher/rosterView";
import type { RosterEntry } from "@/lib/teacher/types";

const COLUMNS: { key: SortKey; label: string }[] = [
    { key: "name", label: "Student" }, { key: "group", label: "Group" }, { key: "last", label: "Last active" }, { key: "sessions", label: "Sessions 7d" },
    { key: "avgWpm", label: "Avg WPM" }, { key: "bestWpm", label: "Best WPM" }, { key: "accuracy", label: "Accuracy" }, { key: "trend", label: "Trend" },
];
const num = (n: number | null) => (n == null ? "–" : String(Math.round(n)));

/** Sortable, filterable roster with row selection and a bulk bar. */
export default function RosterTable({ rows, onFeedback }: { rows: RosterEntry[]; onFeedback: (linkIds: string[]) => void }) {
    const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "name", dir: "asc" });
    const [group, setGroup] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const groups = useMemo(() => rosterGroups(rows), [rows]);
    const hasUngrouped = rows.some(r => !r.groupLabel);
    const view = useMemo(() => sortRoster(filterRoster(rows, { group, query }), sort.key, sort.dir), [rows, group, query, sort]);
    const visibleIds = view.map(r => r.linkId);
    const chosen = [...selected].filter(id => rows.some(r => r.linkId === id));
    const allVisible = visibleIds.length > 0 && visibleIds.every(id => selected.has(id));
    const toggle = (id: string) => setSelected(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const toggleAll = () => setSelected(prev => { const n = new Set(prev); visibleIds.forEach(id => (allVisible ? n.delete(id) : n.add(id))); return n; });
    const setSortKey = (key: SortKey) => setSort(s => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "group" ? "asc" : "desc" }));

    if (!rows.length) {
        return (
            <Card className="tdb-card" aria-labelledby="tdb-roster-title">
                <Card.Header><Card.Title id="tdb-roster-title">Students</Card.Title></Card.Header>
                <Card.Content><p className="tdb-empty">No students yet. Share your join code above and approved students will appear here with their practice stats.</p></Card.Content>
            </Card>
        );
    }
    return (
        <Card className="tdb-card" aria-labelledby="tdb-roster-title">
            <Card.Header><Card.Title id="tdb-roster-title">Students</Card.Title><Card.Description>{view.length} of {rows.length} shown. Select a row for the full student view.</Card.Description></Card.Header>
            <Card.Content>
                <div className="tdb-filters">
                    <TextField value={query} onChange={setQuery} className="tdb-search"><Label>Search students</Label><div className="tdb-search-field"><Search size={14} aria-hidden="true" /><Input placeholder="Name or group" /></div></TextField>
                    {(groups.length > 0) && (
                        <Select className="tdb-groupfilter" value={group ?? "__all"} onChange={v => setGroup(v === "__all" ? null : String(v ?? ""))}>
                            <Label>Group</Label>
                            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
                            <Select.Popover><ListBox>
                                <ListBox.Item id="__all" textValue="All groups"><Label>All groups</Label></ListBox.Item>
                                {groups.map(g => <ListBox.Item id={g} key={g} textValue={g}><Label>{g}</Label></ListBox.Item>)}
                                {hasUngrouped && <ListBox.Item id={UNGROUPED} textValue="No group"><Label>No group</Label></ListBox.Item>}
                            </ListBox></Select.Popover>
                        </Select>
                    )}
                </div>
                {chosen.length > 0 && (
                    <div className="tdb-bulk" role="region" aria-label="Bulk actions">
                        <span>{chosen.length} selected</span>
                        <KeyButton size="sm" variant="primary" onPress={() => onFeedback(chosen)}>Send feedback</KeyButton>
                        <KeyLink size="sm" href={`/teacher/challenges/?assign=${chosen.map(encodeURIComponent).join(",")}`}>Assign challenge</KeyLink>
                        <KeyButton size="sm" variant="ghost" onPress={() => setSelected(new Set())}>Clear</KeyButton>
                    </div>
                )}
                {view.length === 0 ? <p className="tdb-empty">No students match your filters.</p> : (
                    <div className="tdb-table-wrap">
                        <table className="tdb-table">
                            <thead>
                                <tr>
                                    <th scope="col" className="tdb-check"><Checkbox isSelected={allVisible} onChange={toggleAll} aria-label="Select all shown students"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control></Checkbox></th>
                                    {COLUMNS.map(c => (
                                        <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                                            <KeyButton size="sm" variant="ghost" className="tdb-sort" onPress={() => setSortKey(c.key)}>{c.label}{sort.key === c.key && (sort.dir === "asc" ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />)}</KeyButton>
                                        </th>
                                    ))}
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {view.map(r => {
                                    const status = rosterStatus(r), trend = trendLabel(r.trendPct);
                                    const href = `/teacher/student/?id=${encodeURIComponent(r.linkId)}`;
                                    return (
                                        <tr key={r.linkId} className="tdb-row" data-selected={selected.has(r.linkId) ? "true" : undefined} onClick={e => { if (!(e.target as HTMLElement).closest("a,button,input,label")) window.location.href = href; }}>
                                            <td className="tdb-check"><Checkbox isSelected={selected.has(r.linkId)} onChange={() => toggle(r.linkId)} aria-label={`Select ${r.displayName}`}><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control></Checkbox></td>
                                            <th scope="row" data-label="Student" className="tdb-name"><TextLink href={href} variant="text">{r.displayName}</TextLink>{r.unreadFromStudent > 0 && <Chip size="sm" variant="soft" color="accent"><Chip.Label>{r.unreadFromStudent} new {r.unreadFromStudent === 1 ? "reply" : "replies"}</Chip.Label></Chip>}</th>
                                            <td data-label="Group">{r.groupLabel ?? "–"}</td>
                                            <td data-label="Last practice">{lastPracticeLabel(r.lastSessionAt)}</td>
                                            <td data-label="Sessions 7d">{r.sessions7d}</td>
                                            <td data-label="Avg WPM">{num(r.avgWpm)}</td>
                                            <td data-label="Best WPM">{num(r.bestWpm)}</td>
                                            <td data-label="Accuracy">{r.avgAccuracy == null ? "–" : `${Math.round(r.avgAccuracy)}%`}</td>
                                            <td data-label="Trend"><span className="tdb-trend" data-tone={trend.tone}><span aria-hidden="true">{trend.arrow}</span> {trend.text}</span></td>
                                            <td data-label="Status"><Chip size="sm" variant="soft" color={status.color}><Chip.Label>{status.label}</Chip.Label></Chip></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card.Content>
        </Card>
    );
}
