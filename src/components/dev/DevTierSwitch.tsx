import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { GripVertical } from "lucide-react";
import { devTier, setDevTier, type DevTier } from "@/lib/devTier";
import "@/styles/ui.css";
import "@/styles/dev-tier.css";

type Choice = DevTier | "off";
const CHOICES: Array<{ id: Choice; label: string }> = [
    { id: "off", label: "Real" },
    { id: "guest", label: "Guest" },
    { id: "free", label: "Free" },
    { id: "pro", label: "Pro" },
];
const POSITION_KEY = "dev:tier-switch-position";
type Position = { x: number; y: number };

const clamp = (pos: Position, el: HTMLElement | null): Position => {
    const w = el?.offsetWidth ?? 240, h = el?.offsetHeight ?? 60;
    return { x: Math.min(Math.max(8, pos.x), window.innerWidth - w - 8), y: Math.min(Math.max(8, pos.y), window.innerHeight - h - 8) };
};

/** Dev-only floating switch for `?tier=` (see `lib/devTier.ts`). Mounted by `BaseLayout` under `astro dev` only. */
export default function DevTierSwitch() {
    const ref = useRef<HTMLDivElement>(null);
    const drag = useRef<{ dx: number; dy: number; id: number } | null>(null);
    const [tier, setTier] = useState<Choice>("off");
    const [pos, setPos] = useState<Position | null>(null);

    useEffect(() => {
        setTier(devTier() ?? "off");
        let saved: Position | null = null;
        try { saved = JSON.parse(localStorage.getItem(POSITION_KEY) || "null"); } catch { /* ignore */ }
        setPos(clamp(saved ?? { x: 16, y: window.innerHeight - 120 }, ref.current));
        const onResize = () => setPos(p => (p ? clamp(p, ref.current) : p));
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
        if (!pos) return;
        drag.current = { dx: event.clientX - pos.x, dy: event.clientY - pos.y, id: event.pointerId };
        event.currentTarget.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
        if (drag.current?.id !== event.pointerId) return;
        setPos(clamp({ x: event.clientX - drag.current.dx, y: event.clientY - drag.current.dy }, ref.current));
    };
    const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
        if (drag.current?.id !== event.pointerId) return;
        drag.current = null;
        setPos(p => { if (p) localStorage.setItem(POSITION_KEY, JSON.stringify(p)); return p; });
    };
    // Arrow keys move the panel for keyboard users.
    const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        const step = event.shiftKey ? 40 : 10;
        const delta: Record<string, Position> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
        const d = delta[event.key];
        if (!d || !pos) return;
        event.preventDefault();
        const next = clamp({ x: pos.x + d.x, y: pos.y + d.y }, ref.current);
        setPos(next);
        localStorage.setItem(POSITION_KEY, JSON.stringify(next));
    };

    return (
        <div ref={ref} className="dev-tier" role="region" aria-label="Dev account tier" data-tier={tier}
            style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}>
            <button type="button" className="dev-tier__handle" aria-label="Move the dev tier switch (drag or use arrow keys)"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}>
                <GripVertical size={14} aria-hidden="true" />
                <span>Dev tier</span>
            </button>
            <ToggleButtonGroup className="key-group dev-tier__choices" aria-label="Preview the site as" selectionMode="single" disallowEmptySelection
                selectedKeys={new Set([tier])}
                onSelectionChange={keys => {
                    const next = Array.from(keys)[0] as Choice | undefined;
                    if (!next || next === tier) return;
                    setTier(next);
                    setDevTier(next === "off" ? null : next);
                }}>
                {CHOICES.map(choice => <ToggleButton key={choice.id} id={choice.id} size="sm" className="key-btn key-btn--ghost dev-tier__key">{choice.label}</ToggleButton>)}
            </ToggleButtonGroup>
        </div>
    );
}
