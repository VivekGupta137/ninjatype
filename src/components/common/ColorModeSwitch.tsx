import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useColorMode } from "@/hooks/useColorMode";
import { $colorMode } from "@/store/colorMode";
import { COLOR_MODE_PREFERENCES, type ColorModePreference } from "@/lib/colorMode";
import "@/styles/ui.css";

type Labels = Record<(typeof COLOR_MODE_PREFERENCES)[number], string> & { group: string };
const EN: Labels = { light: "Light", dark: "Dark", system: "System", group: "Colour mode" };
const ICONS = { light: Sun, dark: Moon, system: Monitor };

/** Light / Dark / System segmented keys. Until the visitor chooses, the theme's native mode shows as selected. */
export default function ColorModeSwitch({ labels = EN, className = "" }: { labels?: Labels; className?: string }) {
    const { preference, mode } = useColorMode();
    const selected: ColorModePreference = preference || mode || "";
    return (
        <ToggleButtonGroup className={`key-group color-mode-switch ${className}`} selectionMode="single" disallowEmptySelection aria-label={labels.group}
            selectedKeys={selected ? new Set([selected]) : new Set()}
            onSelectionChange={keys => { const k = [...keys][0]; if (k === "light" || k === "dark" || k === "system") $colorMode.set(k); }}>
            {COLOR_MODE_PREFERENCES.map(k => {
                const Icon = ICONS[k];
                return (
                    <ToggleButton key={k} id={k} className="key-btn key-btn--ghost" size="sm">
                        <Icon size={14} aria-hidden="true" />{labels[k]}
                    </ToggleButton>
                );
            })}
        </ToggleButtonGroup>
    );
}
