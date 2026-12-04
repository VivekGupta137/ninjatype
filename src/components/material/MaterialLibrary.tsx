import { useState } from "react";
import { Chip, Input, Label, ListBox, Select, TextField } from "@heroui/react";
import { FileText, Pencil, Play, Plus, Trash2 } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import { useEntitlement } from "@/hooks/useEntitlement";
import { materialLimit } from "@/lib/entitlements";
import { MAX_MATERIAL_CHARS, buildRun, countWords, filterMaterials, splitSections, type ActiveRun, type Material, type MaterialSort } from "@/lib/customMaterial";
import { updateMaterialOrganization } from "@/store/customMaterial";

const SORTS: [MaterialSort, string][] = [["recent", "Newest"], ["title", "Title"], ["practised", "Last practised"]];
const dateFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short" });

type Props = {
    materials: Material[];
    active: ActiveRun | null;
    onContinue: () => void;
    onAdd: () => void;
    onOpen: (id: string, from: "resume" | "start") => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
};

export default function MaterialLibrary({ materials, active, onContinue, onAdd, onOpen, onEdit, onDelete }: Props) {
    const [confirming, setConfirming] = useState<string | null>(null);
    const { pro, enabled, locked, pending } = useEntitlement("materialCapacity");
    const library = useEntitlement("materialLibrary");
    const organized = library.enabled && library.pro;
    const [query, setQuery] = useState("");
    const [tag, setTag] = useState("");
    const [sort, setSort] = useState<MaterialSort>("recent");
    const [favorites, setFavorites] = useState(false);
    const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
    const [error, setError] = useState(false);
    const tags = organized ? [...new Set(materials.flatMap(item => item.tags ?? []))].sort() : [];
    const visible = organized ? filterMaterials(materials, query, tags.includes(tag) ? tag : "", favorites, sort) : materials;
    const limit = materialLimit(pro, enabled);
    // While the account resolves, do not flash a Free limit at Pro users.
    const full = !pending && materials.length >= limit;
    const last = active ? materials.find(item => item.id === active.materialId) : undefined;
    const lastRun = last && active ? buildRun(last, active.mode, active.section) : null;
    return (
        <section className="mm-view" aria-labelledby="mm-heading">
            <header className="mm-head">
                <div>
                    <h2 id="mm-heading" className="mm-title">Your material</h2>
                    <p className="mm-sub">Stored in this browser only. Never uploaded.</p>
                </div>
                <div className="mm-add">
                    <KeyButton variant="primary" onPress={onAdd} isDisabled={full}>
                        <Plus size={16} aria-hidden="true" />Add material
                    </KeyButton>
                </div>
            </header>
            {last && lastRun && (
                <div className="mm-continue">
                    <p>
                        <strong>{last.title}</strong>
                        <span>{lastRun.totalSections > 1 ? (lastRun.mode === "whole" ? `Whole text from section ${lastRun.section + 1} of ${lastRun.totalSections}` : `Section ${lastRun.section + 1} of ${lastRun.totalSections}`) : "Whole text"}</span>
                    </p>
                    <KeyButton variant="primary" onPress={onContinue}><Play size={16} aria-hidden="true" />Continue practice</KeyButton>
                </div>
            )}
            {full && <p className="mm-note" role="status">{locked
                ? `The free plan allows ${limit} saved items. You can still practise with or edit all your saved items.`
                : `You have reached the limit of ${limit} items. Remove an item to make room.`}</p>}
            {full && locked && <ProUpgradeLink feature="materialCapacity">Add more material with Pro</ProUpgradeLink>}

            {library.locked && materials.length > 0 && <ProUpgradeLink feature="materialLibrary">Organize your library with Pro</ProUpgradeLink>}
            {organized && materials.length > 0 && <div className="mm-library-tools">
                <TextField value={query} onChange={setQuery}><Label>Search material</Label><Input type="search" /></TextField>
                <Select value={tags.includes(tag) ? tag : "__all"} onChange={value => setTag(value === "__all" ? "" : String(value ?? ""))}><Label>Tag</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>
                    <ListBox.Item id="__all" textValue="All tags"><Label>All tags</Label></ListBox.Item>
                    {tags.map(value => <ListBox.Item id={value} key={value} textValue={value}><Label>{value}</Label></ListBox.Item>)}
                </ListBox></Select.Popover></Select>
                <Select value={sort} onChange={value => setSort(value as MaterialSort)}><Label>Sort by</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>
                    {SORTS.map(([id, label]) => <ListBox.Item id={id} key={id} textValue={label}><Label>{label}</Label></ListBox.Item>)}
                </ListBox></Select.Popover></Select>
                <KeyButton size="sm" aria-pressed={favorites} isActive={favorites} onPress={() => setFavorites(value => !value)}>Favourites only</KeyButton>
            </div>}
            {organized && error && <p className="mm-note" role="alert">Could not save library changes in this browser.</p>}
            {materials.length === 0 ? (
                <div className="mm-empty">
                    <FileText size={28} aria-hidden="true" />
                    <p><strong>No material yet</strong></p>
                    <p>Paste a passage you want to get faster at typing. Up to {MAX_MATERIAL_CHARS.toLocaleString("en")} characters each.</p>
                    <KeyButton variant="primary" onPress={onAdd}><Plus size={16} aria-hidden="true" />Add your first material</KeyButton>
                </div>
            ) : visible.length === 0 ? <p className="mm-note" role="status">No material matches these filters.</p> : (
                <ul className="mm-list" aria-label="Your material">
                    {visible.map(item => {
                        const sections = splitSections(item.text).length;
                        return (
                            <li key={item.id} className="mm-item">
                                <div className="mm-item-main">
                                    <span className="mm-item-title">{item.title}</span>
                                    <span className="mm-item-meta">
                                        <Chip size="sm" variant="soft"><Chip.Label>{countWords(item.text).toLocaleString("en")} words</Chip.Label></Chip>
                                        {sections > 1 && (
                                            <Chip size="sm" variant="soft"><Chip.Label>{item.nextSection > 0 ? `Section ${item.nextSection + 1} of ${sections}` : `${sections} sections`}</Chip.Label></Chip>
                                        )}
                                        {item.bestWpm && <Chip size="sm" variant="soft" color="success"><Chip.Label>Best {item.bestWpm} WPM</Chip.Label></Chip>}
                                        <span>{item.lastPracticedAt ? `Practised ${dateFormat.format(item.lastPracticedAt)}` : `Added ${dateFormat.format(item.createdAt)}`}</span>
                                    </span>
                                </div>
                                {organized && <div className="mm-library-tools">
                                    {item.tags?.map(value => <Chip key={value} size="sm" variant="soft"><Chip.Label>{value}</Chip.Label></Chip>)}
                                    <KeyButton size="sm" aria-label={`Favourite ${item.title}`} aria-pressed={!!item.favorite} isActive={!!item.favorite} onPress={() => setError(!updateMaterialOrganization(item.id, { favorite: !item.favorite }))}>Favourite</KeyButton>
                                    {editing?.id === item.id ? <>
                                        <TextField value={editing.value} onChange={value => setEditing({ id: item.id, value })}><Label>Tags (comma separated)</Label><Input maxLength={200} /></TextField>
                                        <KeyButton size="sm" onPress={() => { const saved = updateMaterialOrganization(item.id, { tags: editing.value.split(",") }); setError(!saved); if (saved) setEditing(null); }}>Save tags</KeyButton>
                                        <KeyButton size="sm" variant="ghost" onPress={() => setEditing(null)}>Cancel</KeyButton>
                                    </> : <KeyButton size="sm" variant="ghost" onPress={() => setEditing({ id: item.id, value: (item.tags ?? []).join(", ") })}>Edit tags</KeyButton>}
                                </div>}
                                <div className="mm-item-actions">
                                    {item.nextSection > 0 && sections > 1 ? (
                                        <>
                                            <KeyButton variant="primary" size="sm" onPress={() => onOpen(item.id, "resume")} aria-label={`Resume ${item.title} at section ${item.nextSection + 1}`}>
                                                <Play size={14} aria-hidden="true" />Resume section {item.nextSection + 1}
                                            </KeyButton>
                                            <KeyButton variant="secondary" size="sm" onPress={() => onOpen(item.id, "start")} aria-label={`Start ${item.title} from the beginning`}>
                                                Start over
                                            </KeyButton>
                                        </>
                                    ) : (
                                        <KeyButton variant="primary" size="sm" onPress={() => onOpen(item.id, "start")} aria-label={`Start practice: ${item.title}`}>
                                            <Play size={14} aria-hidden="true" />Start practice
                                        </KeyButton>
                                    )}
                                    {confirming === item.id ? (
                                        <>
                                            <KeyButton variant="danger" size="sm" onPress={() => { setConfirming(null); onDelete(item.id); }}>Delete "{item.title.slice(0, 24)}"</KeyButton>
                                            <KeyButton variant="ghost" size="sm" onPress={() => setConfirming(null)}>Cancel</KeyButton>
                                        </>
                                    ) : (
                                        <>
                                            <KeyButton variant="ghost" size="sm" isIconOnly aria-label={`Edit ${item.title}`} onPress={() => onEdit(item.id)}><Pencil size={15} aria-hidden="true" /></KeyButton>
                                            <KeyButton variant="ghost" size="sm" isIconOnly aria-label={`Delete ${item.title}`} onPress={() => setConfirming(item.id)}><Trash2 size={15} aria-hidden="true" /></KeyButton>
                                        </>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
