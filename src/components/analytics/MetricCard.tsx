import type { ReactNode } from "react";
import { Card } from "@heroui/react";
import { InfoTip } from "@/components/ui/InfoTip";
import "@/styles/results.css";

/** Small metric card used for the secondary stats. `info` adds an ⓘ popover explaining the number (`infoLabel` names it for screen readers). */
export function MetricCard({ icon, label, value, unit, chip, tone, info, infoLabel }: { icon: ReactNode; label: string; value: ReactNode; unit?: string; chip?: ReactNode; tone?: "success" | "error" | "primary" | "warning"; info?: ReactNode; infoLabel?: string }) {
    return (
        <Card className="res-stat" data-tone={tone}>
            <Card.Content>
                <span className="res-stat-label">{icon}{label}{info && <CardInfo label={infoLabel ?? `About ${label.toLowerCase()}`} title={label}>{info}</CardInfo>}</span>
                <span className="res-stat-value">{value}{unit && <small> {unit}</small>}</span>
                {chip && <span className="res-stat-chip">{chip}</span>}
            </Card.Content>
        </Card>
    );
}

/** ⓘ key for a card heading or metric label: what the number means and how to read it. */
export function CardInfo({ label, title, children }: { label: string; title: string; children: ReactNode }) {
    return <InfoTip iconOnly label={label} title={title} placement="bottom end">{children}</InfoTip>;
}
