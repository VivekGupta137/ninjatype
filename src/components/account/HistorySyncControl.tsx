import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { Hint } from "@/components/ui/InfoTip";
import KeyButton from "@/components/ui/KeyButton";
import AsyncButton from "@/components/ui/AsyncButton";
import KeyLink from "@/components/ui/KeyLink";
import { $account, refreshAccount } from "@/store/account";
import { $syncStatus, disableSync, enableSync, isSyncEnabledFor, runSync } from "@/store/historySync";
import "@/styles/ui.css";
import "@/styles/account.css";

const timeLabel = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Runs a sync and rejects when it fails (or can't start offline), so AsyncButton can show the result tooltip. */
async function syncOrThrow(start: () => Promise<void>): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("You're offline");
    await start();
    const status = $syncStatus.get();
    if (status.state === "error") throw new Error(status.message || "Could not sync history.");
}
const syncError = (error: unknown) => `Sync failed${error instanceof Error && error.message ? `: ${error.message}` : ""}`;

/** Compact sync controls for /history/ (beside "Practice again") and /account/. Syncs once when the page opens (if signed in and on), then on demand. */
export default function HistorySyncControl() {
    const account = useStore($account);
    const status = useStore($syncStatus);
    const userId = account.status === "in" ? account.user.id : null;
    // Any verified account backs up; Pro downloads the complete history, free accounts the last 2 weeks.
    const verified = account.status === "in" && account.user.emailVerified;
    const [enabled, setEnabled] = useState(false);

    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    useEffect(() => {
        const on = userId && verified ? isSyncEnabledFor(userId) : false;
        setEnabled(on);
        if (on) void runSync();
    }, [userId, verified]);

    if (account.status === "loading" || account.status === "error") return null;
    if (!userId) return <KeyLink href="/account/"><Cloud size={16} aria-hidden="true" /> Sign in to sync</KeyLink>;

    if (!verified) return <KeyLink href="/account/"><Cloud size={16} aria-hidden="true" /> Verify email to sync</KeyLink>;

    const syncing = status.state === "syncing";
    const failed = status.state === "error";
    const state = syncing ? "Syncing…"
        : failed ? `Sync failed${status.message ? `: ${status.message}` : ""}`
        : status.lastSyncedAt ? `Synced ${timeLabel(status.lastSyncedAt)}` : "Not synced yet";

    // One AsyncButton for both states, so its result tooltip survives turning sync on.
    return (
        <div className="key-split" role="group" aria-label="History data sync">
            <AsyncButton
                isDisabled={enabled && syncing}
                aria-label={enabled ? `Sync now. ${state}` : undefined}
                className={enabled && failed ? "key-split-error" : undefined}
                icon={enabled ? <RefreshCw size={16} className={syncing ? "acct-spin" : undefined} aria-hidden="true" /> : <Cloud size={16} aria-hidden="true" />}
                successMessage={enabled ? "History synced" : "Sync turned on · history synced"}
                errorMessage={syncError}
                onAction={() => {
                    if (enabled) return syncOrThrow(runSync);
                    setEnabled(true);
                    return syncOrThrow(() => enableSync(userId));
                }}
            >
                {enabled ? "Sync now" : "Sync this device"}
            </AsyncButton>
            {enabled && (
                <Hint text="Turn off sync on this device">
                    <KeyButton isIconOnly aria-label="Turn off sync on this device" onPress={() => { disableSync(); setEnabled(false); }}>
                        <CloudOff size={16} aria-hidden="true" />
                    </KeyButton>
                </Hint>
            )}
        </div>
    );
}
