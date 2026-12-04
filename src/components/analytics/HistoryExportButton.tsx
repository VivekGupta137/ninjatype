import { Download } from "lucide-react";
import KeyButton from "@/components/ui/KeyButton";
import { ProUpgradeLink } from "@/components/ui/ProLock";
import { useEntitlement } from "@/hooks/useEntitlement";
import { entitlementFor, FEATURES } from "@/lib/entitlements";
import { historyExport, type HistoryExportFormat } from "@/lib/historyExport";
import { $account } from "@/store/account";
import { $history } from "@/store/history";
import { getKeyStatsForRange } from "@/store/keypressAnalytics";

function download(format: HistoryExportFormat) {
    // Read current entitlement and data at click time, not from the rendered history window.
    const { pro, enabled } = entitlementFor("historyExport", $account.get());
    if (!enabled || !pro) return;
    const { filename, mime, content } = historyExport(format, $history.get().sessions, getKeyStatsForRange("overTime"));
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function ExportControls() {
    const { locked, pending } = useEntitlement("historyExport");
    if (locked) return <ProUpgradeLink feature="historyExport">Export history</ProUpgradeLink>;
    return (
        <div className="history-export" role="group" aria-label="Export history">
            <KeyButton size="sm" isDisabled={pending} onPress={() => download("json")}><Download size={14} aria-hidden="true" />History JSON</KeyButton>
            <KeyButton size="sm" isDisabled={pending} onPress={() => download("sessions-csv")}>Sessions CSV</KeyButton>
            <KeyButton size="sm" isDisabled={pending} onPress={() => download("keys-csv")}>Key stats CSV</KeyButton>
        </div>
    );
}

export default function HistoryExportButton() {
    return FEATURES.historyExport.enabled ? <ExportControls /> : null;
}
