import { useCallback, useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { FileText } from "lucide-react";
import { Label, TextArea, TextField } from "@heroui/react";
import { buildRun, type CustomRun } from "@/lib/customMaterial";
import { $activeRun, $lowercase, $materials, deleteMaterial, loadMaterials, saveActiveRun, saveMaterial, type SaveError } from "@/store/customMaterial";
import { $customRun } from "@/store/customRun";
import { endCustomRun, startCustomRun } from "@/store/customPractice";
import RequireAccount from "@/components/account/RequireAccount";
import { fetchGateFlags } from "@/lib/accountGateFlags";
import MaterialEditor from "./MaterialEditor";
import MaterialLibrary from "./MaterialLibrary";
import MaterialPractice from "./MaterialPractice";
import "@/styles/my-material.css";

type View = { name: "library" } | { name: "edit"; id?: string } | { name: "practice"; id: string };

function MaterialTool() {
    const materials = useStore($materials);
    const run = useStore($customRun);
    const active = useStore($activeRun);
    const [view, setView] = useState<View>({ name: "library" });
    const [fromTraining, setFromTraining] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("from") === "training");

    useEffect(() => {
        loadMaterials();
        const leave = () => endCustomRun();
        document.addEventListener("astro:before-swap", leave);
        return () => { document.removeEventListener("astro:before-swap", leave); leave(); };
    }, []);

    const goLibrary = useCallback(() => { endCustomRun(); setFromTraining(false); setView({ name: "library" }); }, []);
    const begin = useCallback((id: string, next: CustomRun) => { saveActiveRun({ materialId: id, mode: next.mode, section: next.section }); startCustomRun(next); setView({ name: "practice", id }); }, []);

    // /my-material/?start=<id> (from the Pro training plan) opens that material in whole-text mode.
    const [startId] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("start")));
    const [started, setStarted] = useState(false);
    useEffect(() => {
        if (!materials || !startId || started) return;
        setStarted(true);
        const m = materials.find(item => item.id === startId);
        if (m) begin(m.id, buildRun(m, "whole", 0, $lowercase.get()));
        window.history.replaceState(null, "", window.location.pathname);
    }, [materials, startId, started, begin]);

    if (!materials) return <div className="mm-page" aria-busy="true" />;
    const find = (id?: string) => materials.find(item => item.id === id);

    if (view.name === "practice") {
        const material = find(view.id);
        if (!material || !run) { queueMicrotask(goLibrary); return null; }
        return <MaterialPractice material={material} run={run} onRun={next => begin(material.id, next)} onBack={goLibrary} fromTraining={fromTraining} />;
    }

    return (
        <div className="mm-page">
            {view.name === "library" && (
                <MaterialLibrary materials={materials} active={active}
                    onContinue={() => { const m = find(active?.materialId); if (m && active) begin(m.id, buildRun(m, active.mode, active.section, $lowercase.get())); }}
                    onAdd={() => setView({ name: "edit" })}
                    onOpen={(id, from) => { const m = find(id); if (m) begin(id, buildRun(m, "sections", from === "resume" ? m.nextSection : 0, $lowercase.get())); }}
                    onEdit={id => setView({ name: "edit", id })}
                    onDelete={id => { deleteMaterial(id); }} />
            )}
            {view.name === "edit" && (
                <MaterialEditor key={view.id ?? "new"} material={find(view.id)}
                    onCancel={() => setView({ name: "library" })}
                    onSave={(draft): SaveError | null => {
                        const result = saveMaterial(draft);
                        if (!result.ok) return result.error;
                        setView({ name: "library" });
                        return null;
                    }} />
            )}
        </div>
    );
}

const SAMPLE = "The patient presented with a persistent cough and mild fever. Chest examination was clear, and a short course of treatment was prescribed.";

/** What guests see behind the prompt, and while the account loads, so the tool never looks empty. */
function MaterialPreview() {
    return (
        <div className="mm-page mm-locked-preview">
            <TextField value={SAMPLE} isReadOnly isDisabled>
                <Label>Your text</Label>
                <TextArea rows={5} tabIndex={-1} />
            </TextField>
        </div>
    );
}

/** Own-text practice needs a free account with a verified email (client-only gate: the texts live in this browser). */
export default function MyMaterial() {
    const [enabled, setEnabled] = useState(true);
    useEffect(() => { void fetchGateFlags().then(f => setEnabled(f.material)); }, []);
    return (
        <RequireAccount
            surface="material"
            enabled={enabled}
            failOpen
            icon={<FileText size={20} />}
            eyebrow="Free account"
            title="Practise with your own text"
            reason="Please sign in with a free verified account to save and practise your own texts. Everything you paste stays private in this browser."
            highlights={[
                "Paste notes, clauses, code, or vocabulary and practise section by section",
                "Track live WPM and accuracy on the exact material you type every day",
                "Saved locally in this browser only — never uploaded to our servers",
            ]}
            note="Free forever · takes just a moment to set up."
            preview={<MaterialPreview />}
        >
            <MaterialTool />
        </RequireAccount>
    );
}
