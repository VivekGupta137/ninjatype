import { useEffect, useRef, type ReactNode } from "react";
import { Tabs } from "@heroui/react";
import "@/styles/ui.css";

export type FilterTabItem<K extends string = string> = {
    id: K;
    label: ReactNode;
    /** Plain-text name for screen readers/typeahead when `label` contains extra markup (e.g. a Pro pill). */
    textValue?: string;
};

export type FilterTabsProps<K extends string> = {
    items: readonly FilterTabItem<K>[];
    selectedKey: K;
    onSelectionChange: (key: K) => void;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    /** `primary` = pill on a track (default), `secondary` = underline. */
    variant?: "primary" | "secondary";
    /** `sm` for card headers, `md` for page-level filters. */
    size?: "sm" | "md";
    /** Stretch the tabs to the container width (equal-width segments). */
    fullWidth?: boolean;
    className?: string;
};

/**
 * HeroUI Tabs used as a single-choice filter (time range, test mode, chart metric).
 * The list never wraps: on narrow screens it scrolls sideways. There are no panels —
 * the selection filters content elsewhere on the page.
 */
export default function FilterTabs<K extends string>({
    items,
    selectedKey,
    onSelectionChange,
    variant = "primary",
    size = "md",
    fullWidth = false,
    className,
    ...aria
}: FilterTabsProps<K>) {
    const containerRef = useRef<HTMLDivElement>(null);
    // Keep the selected tab visible when the list scrolls sideways (narrow screens).
    useEffect(() => {
        const list = containerRef.current?.querySelector<HTMLElement>(".tabs__list");
        if (!list) return;
        const reveal = () => {
            const tab = list.querySelector<HTMLElement>('[data-selected="true"]');
            if (!tab || list.scrollWidth <= list.clientWidth) return;
            const start = tab.offsetLeft - list.offsetLeft;
            const end = start + tab.offsetWidth;
            if (start < list.scrollLeft) list.scrollLeft = start - 8;
            else if (end > list.scrollLeft + list.clientWidth) list.scrollLeft = end - list.clientWidth + 8;
        };
        reveal();
        const observer = new ResizeObserver(reveal);
        observer.observe(list);
        return () => observer.disconnect();
    }, [selectedKey]);
    return (
        <div ref={containerRef} className="ftabs-host">
            <Tabs
                variant={variant}
                selectedKey={selectedKey}
                onSelectionChange={key => onSelectionChange(String(key) as K)}
                className={["ftabs", `ftabs--${size}`, fullWidth && "ftabs--full", className].filter(Boolean).join(" ")}
            >
                <Tabs.ListContainer>
                    <Tabs.List {...aria}>
                        {items.map(item => (
                            <Tabs.Tab key={item.id} id={item.id} aria-label={item.textValue}>
                                {item.label}
                                <Tabs.Indicator />
                            </Tabs.Tab>
                        ))}
                    </Tabs.List>
                </Tabs.ListContainer>
            </Tabs>
        </div>
    );
}
