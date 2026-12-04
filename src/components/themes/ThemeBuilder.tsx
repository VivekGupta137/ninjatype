import { useEffect, useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import { Chip, ColorSwatch, Input, Label, TextArea, TextField } from "@heroui/react";
import { Palette, Pencil, Plus } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import Notice from "@/components/ui/Notice";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { ProGate } from "@/components/ui/ProBadge";
import KeyLink from "@/components/ui/KeyLink";
import ThemeColorControl from "@/components/themes/ThemeColorControl";
import { $account, refreshAccount } from "@/store/account";
import { $activeCustomId, $customThemes } from "@/store/customThemes";
import {
    CUSTOM_COLOR_FIELDS, DEFAULT_CUSTOM_COLORS, MAX_CUSTOM_THEMES, MAX_NAME, cleanName, contrastWarnings, copyName, draftChanged, exportTheme, newThemeId, normalizeHex, parseImport,
    type CustomColorKey, type CustomColors, type CustomTheme,
} from "@/lib/customTheme";
import "@/styles/ui.css";
import "@/styles/theme-builder.css";

interface Draft {
    id: string | null;
    name: string;
    colors: CustomColors;
    hex: Record<CustomColorKey, string>;
    /** What the editor started from; the draft is "unsaved" while it differs from this. */
    baseline: { name: string; colors: CustomColors };
    /** Editor heading, fixed when the editor opens. */
    heading: string;
    /** Changes per editor session so the form can scroll into view and take focus. */
    session: number;
}

const COLOR_DESCRIPTIONS: Record<CustomColorKey, string> = {
    bg: "Page and typing area", altBg: "Cards and panels", main: "Active keys and highlights", pipe: "Caret and secondary highlights",
    text: "Main typing text", docText: "Articles and document text", subText: "Labels and secondary text", subAltText: "Borders and inactive keys",
    error: "Mistyped characters", errorExtra: "Emphasized errors", colorfulError: "Colorful error states", colorfulErrorExtra: "Emphasized colorful errors",
    success: "Correct and completed states", successExtra: "Emphasized success states", starWhite: "White achievement stars", starGreen: "Green achievement stars",
    starYellow: "Yellow achievement stars", starOrange: "Orange achievement stars", starRed: "Red achievement stars",
};

/** Editor draft for a new theme, an edit of a saved one, or a copy (`source` without `id`). */
function openDraft(source?: CustomTheme, mode: "edit" | "copy" = "edit"): Draft {
    const colors = source?.colors ?? DEFAULT_CUSTOM_COLORS;
    const name = source ? (mode === "copy" ? copyName(source.name) : source.name) : "My theme";
    const heading = !source ? "New custom theme" : mode === "copy" ? `Copy of ${source.name}` : `Edit ${source.name}`;
    return {
        id: mode === "edit" ? source?.id ?? null : null,
        name,
        colors,
        hex: { ...colors },
        baseline: { name, colors },
        heading,
        session: Date.now(),
    };
}

const RE_WARNING = /^(Check|Could not|You can keep)/;

/** Pro: build, save, apply, import and export custom color themes. Colors are validated hex only (no free-form CSS). */
export default function ThemeBuilder() {
    const account = useStore($account);
    const themes = useStore($customThemes);
    const activeId = useStore($activeCustomId);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    /** Action waiting on the "discard unsaved changes?" confirmation. */
    const [pending, setPending] = useState<(() => void) | null>(null);
    const [importText, setImportText] = useState("");
    const [showImport, setShowImport] = useState(false);
    const [exportText, setExportText] = useState("");
    const [showErrors, setShowErrors] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);

    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    const session = draft?.session;
    useEffect(() => {
        if (session === undefined) return;
        const form = formRef.current;
        form?.scrollIntoView({ block: "nearest" });
        form?.querySelector<HTMLInputElement>('[name="themeName"]')?.focus();
    }, [session]);

    const isDirty = draft ? draftChanged(draft, draft.baseline) : false;
    useEffect(() => {
        if (!isDirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [isDirty]);

    if (account.status === "loading") return <p className="ctb-note">Loading your account…</p>;
    if (account.status === "error") return <div className="ctb"><p role="alert">Could not load your account. {account.message}</p><div><KeyButton onPress={() => { void refreshAccount(); }}>Try again</KeyButton></div></div>;
    if (account.status !== "in" || !account.pro) {
        return (
            <div className="ctb">
                <p className="ctb-note"><Palette size={14} aria-hidden="true" /> Custom themes are a Pro feature: configure your colors, save up to {MAX_CUSTOM_THEMES}, and share them as a file.</p>
                <div><ProGate><KeyLink href="/pro/" size="sm">Unlock custom themes</KeyLink></ProGate></div>
            </div>
        );
    }

    /** Runs `action` now, or asks first when the open editor has unsaved changes. */
    const guard = (action: () => void) => {
        if (isDirty) setPending(() => action);
        else action();
    };
    const startDraft = (d: Draft) => { setMessage(null); setShowErrors(false); setDraft(d); };
    const closeDraft = () => { setDraft(null); setMessage(null); setShowErrors(false); };

    const warnings = draft ? contrastWarnings(draft.colors) : [];
    const setColor = (key: CustomColorKey, value: string) => setDraft(d => {
        if (!d) return d;
        const hex = normalizeHex(value);
        return { ...d, hex: { ...d.hex, [key]: value }, colors: hex ? { ...d.colors, [key]: hex } : d.colors };
    });
    const revert = () => {
        setShowErrors(false);
        setMessage("Changes reverted to the saved theme.");
        setDraft(d => d && { ...d, name: d.baseline.name, colors: d.baseline.colors, hex: { ...d.baseline.colors } });
    };

    const save = (apply: boolean) => {
        if (!draft) return;
        const name = cleanName(draft.name);
        if (!name) {
            setMessage("Give your theme a name.");
            formRef.current?.querySelector<HTMLInputElement>('[name="themeName"]')?.focus();
            return;
        }
        const invalid = CUSTOM_COLOR_FIELDS.find(f => !normalizeHex(draft.hex[f.key]));
        if (invalid) {
            setShowErrors(true);
            setMessage("Check the highlighted hex values before saving.");
            formRef.current?.querySelector<HTMLInputElement>(`[name="${invalid.key}"]`)?.focus();
            return;
        }
        const id = draft.id ?? newThemeId();
        const existing = themes.some(t => t.id === id);
        if (!existing && themes.length >= MAX_CUSTOM_THEMES) return setMessage(`You can keep ${MAX_CUSTOM_THEMES} custom themes. Delete one first.`);
        const next: CustomTheme = { id, name, colors: draft.colors };
        $customThemes.set(existing ? themes.map(t => (t.id === id ? next : t)) : [...themes, next]);
        if (apply) $activeCustomId.set(id);
        setDraft(null);
        setShowErrors(false);
        setMessage(apply ? `Applied ${name}.` : `Saved ${name}.`);
    };
    const remove = (id: string) => {
        $customThemes.set(themes.filter(t => t.id !== id));
        if (activeId === id) $activeCustomId.set("");
        setDraft(null);
        setMessage("Theme deleted.");
    };
    const copy = async (t: CustomTheme) => {
        try { await navigator.clipboard.writeText(exportTheme(t)); setMessage("Theme copied. Paste it into Import on another device."); }
        catch { setExportText(exportTheme(t)); setMessage("Could not copy automatically. Copy the export text below."); }
    };
    const doImport = () => {
        const result = parseImport(importText);
        if ("error" in result) return setMessage(result.error);
        if (themes.length >= MAX_CUSTOM_THEMES) return setMessage(`You can keep ${MAX_CUSTOM_THEMES} custom themes. Delete one first.`);
        $customThemes.set([...themes, result.theme]);
        setImportText("");
        setShowImport(false);
        setMessage(`Imported ${result.theme.name}.`);
    };

    const editing = draft?.id ? themes.find(t => t.id === draft.id) : undefined;
    const editingApplied = !!editing && editing.id === activeId;
    const atLimit = themes.length >= MAX_CUSTOM_THEMES;

    return (
        <div className="ctb">
            <p className="ctb-note">Create up to {MAX_CUSTOM_THEMES} themes. Your themes are saved on this device; export them to use elsewhere.</p>
            {themes.length > 0 && (
                <ul className="ctb-list" aria-label="Your custom themes">
                    {themes.map(t => {
                        const applied = t.id === activeId;
                        const isEditing = draft?.id === t.id;
                        return (
                            <li key={t.id} className={`ctb-row${isEditing ? " ctb-row--editing" : ""}`}>
                                <ColorSwatch color={t.colors.main} colorName={t.name} size="sm" shape="circle" />
                                <div className="ctb-row-text">
                                    <strong>{t.name}</strong>
                                    {applied && <Chip size="sm" variant="soft" color="accent"><Chip.Label>Applied</Chip.Label></Chip>}
                                </div>
                                <div className="ctb-row-actions">
                                    {applied
                                        ? <KeyButton size="sm" variant="ghost" onPress={() => $activeCustomId.set("")}>Stop using</KeyButton>
                                        : <KeyButton size="sm" variant="primary" onPress={() => $activeCustomId.set(t.id)}>Apply</KeyButton>}
                                    <KeyButton size="sm" variant="ghost" aria-label={`Edit ${t.name}`} isDisabled={isEditing} onPress={() => guard(() => startDraft(openDraft(t)))}><Pencil size={14} aria-hidden="true" /> Edit</KeyButton>
                                    <KeyButton size="sm" variant="ghost" aria-label={`Duplicate ${t.name}`} isDisabled={atLimit} onPress={() => guard(() => startDraft(openDraft(t, "copy")))}>Duplicate</KeyButton>
                                    <KeyButton size="sm" variant="ghost" aria-label={`Export ${t.name}`} onPress={() => { void copy(t); }}>Export</KeyButton>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
            {themes.length === 0 && !draft && <p className="ctb-note">You haven't saved a custom theme yet. Create one to get started, or import one below.</p>}
            <div className="ctb-actions">
                <ProGate><KeyButton size="sm" variant="primary" onPress={() => guard(() => startDraft(openDraft()))} isDisabled={!!draft || atLimit}><Plus size={14} aria-hidden="true" /> New theme</KeyButton></ProGate>
                <KeyButton size="sm" variant="ghost" onPress={() => setShowImport(v => !v)} aria-expanded={showImport}>Import</KeyButton>
            </div>
            {message && <Notice tone={RE_WARNING.test(message) ? "warning" : "success"} role={RE_WARNING.test(message) ? "alert" : "status"} onClose={() => setMessage(null)}>{message}</Notice>}

            {exportText && <div className="ctb-export"><TextField isReadOnly value={exportText}><Label>Theme export</Label><TextArea rows={6} onFocus={e => e.currentTarget.select()} /></TextField><KeyButton size="sm" variant="ghost" onPress={() => setExportText("")}>Close export</KeyButton></div>}
            {showImport && (
                <div className="ctb-import">
                    <TextField value={importText} onChange={setImportText} aria-label="Theme JSON"><Input placeholder='Paste a NinjaType theme file' /></TextField>
                    <KeyButton size="sm" variant="primary" isDisabled={!importText.trim()} onPress={doImport}>Add theme</KeyButton>
                </div>
            )}

            {draft && (
                <form ref={formRef} className="ctb-editor" aria-label="Custom theme editor" onSubmit={e => { e.preventDefault(); save(true); }}>
                    <div className="ctb-editor-head">
                        <div>
                            <strong>{draft.heading}</strong>
                            <p className="ctb-note">{editingApplied ? "This is your applied theme. Saving updates it everywhere on this device." : "Changes stay in this editor until you save. The preview updates as you edit."}</p>
                        </div>
                        {isDirty && <Chip size="sm" variant="soft" color="warning"><Chip.Label>Unsaved changes</Chip.Label></Chip>}
                    </div>
                    <TextField value={draft.name} onChange={name => setDraft(d => d ? { ...d, name } : d)} maxLength={MAX_NAME}><Label>Theme name</Label><Input name="themeName" /></TextField>
                    <div><strong>Live preview</strong></div>
                    <div className="ctb-preview" aria-label="Theme preview" style={{ background: draft.colors.bg, color: draft.colors.text, borderColor: draft.colors.subAltText }}>
                        <div className="ctb-preview-card" style={{ background: draft.colors.altBg, borderColor: draft.colors.subAltText }}>
                            <p>the quick brown <span style={{ color: draft.colors.main }}>fox</span> jumps <span style={{ color: draft.colors.error }}>ovr</span> the <span style={{ color: draft.colors.success }}>lazy</span> dog</p>
                            <small style={{ color: draft.colors.subText }}>62 wpm · 97% accuracy</small>
                        </div>
                    </div>
                    {warnings.length > 0 && <Notice tone="warning" title="Contrast warnings"><ul className="ctb-warn">{warnings.map(w => <li key={w}>{w}</li>)}</ul></Notice>}
                    <p className="ctb-note">Use #RGB or #RRGGBB for exact colors.</p>
                    {[
                        { label: "Base colors", fields: CUSTOM_COLOR_FIELDS.slice(0, 8) },
                        { label: "Feedback colors", fields: CUSTOM_COLOR_FIELDS.slice(8, 14) },
                        { label: "Achievement stars", fields: CUSTOM_COLOR_FIELDS.slice(14) },
                    ].map(group => <fieldset className="ctb-fieldset" key={group.label}><legend>{group.label}</legend>
                        <div className="ctb-grid">
                            {group.fields.map(f => <ThemeColorControl key={f.key} colorKey={f.key} label={f.label} description={COLOR_DESCRIPTIONS[f.key]} color={draft.colors[f.key]} hex={draft.hex[f.key]} showErrors={showErrors} onChange={v => setColor(f.key, v)} />)}
                        </div></fieldset>)}
                    <div className="ctb-actions ctb-editor-actions">
                        <KeyButton type="submit" variant="primary" size="sm">{editingApplied ? "Save changes" : "Save and apply"}</KeyButton>
                        {!editingApplied && <KeyButton size="sm" onPress={() => save(false)}>Save only</KeyButton>}
                        <KeyButton size="sm" variant="ghost" isDisabled={!isDirty} onPress={revert}>Revert changes</KeyButton>
                        <KeyButton size="sm" variant="ghost" onPress={() => guard(closeDraft)}>Cancel</KeyButton>
                        {editing && <KeyButton size="sm" variant="danger" onPress={() => setConfirmDelete(editing.id)}>Delete</KeyButton>}
                    </div>
                </form>
            )}
            <ConfirmDialog isOpen={!!pending} onOpenChange={open => { if (!open) setPending(null); }} title="Discard unsaved changes?" confirmLabel="Discard changes" cancelLabel="Keep editing" tone="primary" onConfirm={() => { pending?.(); }}>
                Your edits to this theme have not been saved and will be lost.
            </ConfirmDialog>
            <ConfirmDialog isOpen={!!confirmDelete} onOpenChange={open => { if (!open) setConfirmDelete(null); }} title="Delete this custom theme?" confirmLabel="Delete theme" onConfirm={() => { if (confirmDelete) remove(confirmDelete); }}>
                {`"${themes.find(t => t.id === confirmDelete)?.name ?? "This theme"}" will be removed from this device. This cannot be undone.`}
            </ConfirmDialog>
        </div>
    );
}
