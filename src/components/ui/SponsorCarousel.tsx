import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@heroui/react";
import { ArrowUpRight } from "lucide-react";
import type { Sponsor } from "@/lib/sponsors";
import { SLOT_MS, activeAt, buildSchedule, dayKey, msToNextSlot, withUtm } from "@/lib/sponsorRotation";
import "@/styles/ui.css";

export type { Sponsor };

/** Same vocabulary as the rest of the kit. secondary = surface card (default), primary = accent-tinted, outline = border only, ghost = no chrome. */
export type SponsorCarouselVariant = "primary" | "secondary" | "outline" | "ghost";
/** Each slide is the kit's link card (`<a className="card-link"><Card>`); the variant picks the HeroUI Card surface. */
const CARD_VARIANT = { primary: "default", secondary: "default", outline: "transparent", ghost: "transparent" } as const;
export const SPONSOR_CAROUSEL_VARIANTS: readonly SponsorCarouselVariant[] = ["primary", "secondary", "outline", "ghost"];

interface Props {
    sponsors: Sponsor[];
    /** UTM campaign, e.g. "header" or "results". */
    slot: string;
    /** Time each sponsor is shown. */
    interval?: number;
    label?: string;
    variant?: SponsorCarouselVariant;
    /** Position text for screen readers, e.g. `(i, n) => \`Sponsor ${i} of ${n}\``. */
    positionLabel?: (position: number, count: number) => string;
    className?: string;
}

/**
 * Minimal sponsor carousel: autoplay, crossfade, no controls. Pauses on hover,
 * focus and touch. Follows the wall clock with a daily seeded order and weights (see lib/sponsorRotation).
 * Each slide is a link card (HeroUI Card in `.card-link`). Dots (bottom-right) mark the active sponsor;
 * a bottom progress line shows how long it stays.
 */
export default function SponsorCarousel({ sponsors, slot, interval = SLOT_MS, label = "Sponsored", variant = "secondary", positionLabel = (i, n) => `${i} / ${n}`, className = "" }: Props) {
    const count = sponsors.length;
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [mounted, setMounted] = useState(false);
    /** Wall-clock time of the last (re)sync; restarts the progress line in step with the slot. */
    const [syncAt, setSyncAt] = useState(0);
    const touchTimer = useRef<number | undefined>(undefined);

    // Clock-dependent, so computed after mount to keep server and client markup equal.
    const schedule = useMemo(() => (mounted ? buildSchedule(sponsors, dayKey()) : []), [mounted, sponsors]);

    useEffect(() => {
        setMounted(true);
        const onVis = () => setHidden(document.hidden);
        onVis();
        document.addEventListener("visibilitychange", onVis);
        return () => { document.removeEventListener("visibilitychange", onVis); window.clearTimeout(touchTimer.current); };
    }, []);

    // Follows the wall clock (same sponsor for every visitor at the same moment); holds while paused or hidden.
    useEffect(() => {
        if (!mounted || count === 0) return;
        if (!paused && !hidden) { setIndex(activeAt(schedule, Date.now(), interval)); setSyncAt(Date.now()); }
        if (count <= 1 || paused || hidden) return;
        const id = window.setTimeout(() => setIndex(activeAt(schedule, Date.now(), interval)), msToNextSlot(Date.now(), interval));
        return () => window.clearTimeout(id);
    }, [mounted, schedule, count, paused, hidden, interval, index]);

    if (count === 0) return null;

    // Touch has no hover: hold the current sponsor briefly after a tap.
    const onTouch = () => {
        setPaused(true);
        window.clearTimeout(touchTimer.current);
        touchTimer.current = window.setTimeout(() => setPaused(false), 8000);
    };

    const holding = paused || hidden;
    const showProgress = mounted && count > 1;
    return (
        <aside
            className={`spc spc--${variant} ${className}`}
            data-paused={holding}
            aria-label={label}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            onTouchStart={onTouch}
        >
            <div className="spc-stage" aria-live="off">
                {sponsors.map((s, i) => {
                    const active = i === index;
                    return (
                        <a
                            key={s.name}
                            className="card-link spc-card"
                            data-active={active}
                            href={withUtm(s.url, slot)}
                            target="_blank"
                            rel="sponsored nofollow noopener noreferrer"
                            tabIndex={active ? 0 : -1}
                            aria-hidden={!active}
                        >
                            <Card variant={CARD_VARIANT[variant]} className="spc-surface">
                                {s.image
                                    ? <img className="spc-media" src={s.image} alt="" width={96} height={72} loading="lazy" decoding="async" />
                                    : s.logo
                                        ? <img className="spc-logo" src={s.logo} alt="" width={32} height={32} />
                                        : <span className="spc-logo spc-mono" aria-hidden="true">{s.name.charAt(0)}</span>}
                                <Card.Header className="spc-head">
                                    <span className="spc-label">{label}</span>
                                    {/* HeroUI title/description styles without Card.Title's <h3>: ads must not add headings to the page outline. */}
                                    <strong className="card__title spc-title">
                                        {s.image && s.logo && <img className="spc-logo spc-logo--inline" src={s.logo} alt="" width={18} height={18} />}
                                        {s.name}
                                    </strong>
                                    {s.description && <span className="card__description">{s.description}</span>}
                                </Card.Header>
                                <ArrowUpRight size={18} aria-hidden="true" className="card-link-arrow spc-arrow" />
                            </Card>
                        </a>
                    );
                })}
            </div>
            {count > 1 && (
                <div className="spc-dots" aria-hidden="true">
                    {sponsors.map((s, i) => <span key={s.name} className="spc-dot" data-active={i === index} />)}
                </div>
            )}
            {count > 1 && <span className="spc-sr">{positionLabel(index + 1, count)}</span>}
            {showProgress && (
                <span key={`${index}-${syncAt}`} className="spc-progress" aria-hidden="true"
                    style={{ animationDuration: `${interval}ms`, animationDelay: `-${syncAt % interval}ms` }} />
            )}
        </aside>
    );
}
