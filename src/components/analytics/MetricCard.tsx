import type { ReactNode } from "react";
import { Card } from "@heroui/react";
import "@/styles/results.css";

/** Small metric card used for the secondary stats. */
export function MetricCard({ icon, label, value, unit, chip, tone }: { icon: ReactNode; label: string; value: ReactNode; unit?: string; chip?: ReactNode; tone?: "success" | "error" | "primary" | "warning" }) {
    return (
        <Card className="res-stat" data-tone={tone}>
            <Card.Content>
                <span className="res-stat-label">{icon}{label}</span>
                <span className="res-stat-value">{value}{unit && <small> {unit}</small>}</span>
                {chip && <span className="res-stat-chip">{chip}</span>}
            </Card.Content>
        </Card>
    );
}
