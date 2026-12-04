import { fetchAuthConfig } from "./accountApi";

/** Per-surface switches. Default on; the server can turn one off without a deploy. */
export interface GateFlags { multiplayer: boolean; material: boolean; learn: boolean }
export const DEFAULT_GATES: GateFlags = { multiplayer: true, material: true, learn: true };

export async function fetchGateFlags(): Promise<GateFlags> {
    const config = await fetchAuthConfig();
    return { ...DEFAULT_GATES, material: config.gates.material, learn: config.gates.learn };
}

/** Multiplayer's switch lives with the Pages function; `/config` stays public and reports `requiresAccount`. */
export async function fetchMultiplayerGate(): Promise<boolean> {
    try {
        const res = await fetch(`/api/multiplayer/config${import.meta.env.DEV ? "/" : ""}`, { cache: "no-store" });
        if (!res.ok) return true;
        return ((await res.json()) as { requiresAccount?: boolean }).requiresAccount !== false;
    } catch { return true; }
}
