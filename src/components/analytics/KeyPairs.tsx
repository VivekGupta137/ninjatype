import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Card, Kbd } from "@heroui/react";
import { Gauge, TriangleAlert } from "lucide-react";
import { rankBigrams, type BigramStat, type BigramTotals } from "@/lib/bigramStats";
import { tr, type LearnLocale } from "@/lib/appLocale";
import "@/styles/results.css";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** True once the element has scrolled into view (immediately without IntersectionObserver or with reduced motion). */
function useInView<T extends Element>() {
    const ref = useRef<T>(null);
    const [inView, setInView] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === "undefined" || reducedMotion()) { setInView(true); return; }
        const observer = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) { setInView(true); observer.disconnect(); }
        }, { threshold: 0.25 });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, inView] as const;
}

/** Counts from 0 to `target` once `run` is true (ease-out, ~700ms after `delay`). Shows the final value under reduced motion. */
function useCountUp(target: number, run: boolean, delay = 0) {
    const [value, setValue] = useState(0);
    useEffect(() => {
        if (!run) return;
        if (reducedMotion()) { setValue(target); return; }
        let frame = 0;
        let start: number | null = null;
        const step = (now: number) => {
            start ??= now + delay;
            const t = Math.min(1, Math.max(0, (now - start) / 700));
            setValue(Math.round(target * (1 - (1 - t) ** 3)));
            if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target, run, delay]);
    return value;
}

interface Row { pair: string; value: number; unit: string; /** Bar fill, 0–1. */ fill: number }

const STAGGER_MS = 70;

function PairRow({ row, index, inView, tone }: { row: Row; index: number; inView: boolean; tone: "warning" | "danger" }) {
    const shown = useCountUp(row.value, inView, index * STAGGER_MS);
    return (
        <li className={`kp-row kp-row--${tone}`} style={{ "--kp-i": index, "--kp-fill": row.fill } as CSSProperties}>
            <span className="kp-rank" aria-hidden="true">{index + 1}</span>
            <span className="kp-keys">{[...row.pair].map((ch, i) => <Kbd key={i} className="kp-key"><Kbd.Content>{ch}</Kbd.Content></Kbd>)}</span>
            <span className="kp-bar" aria-hidden="true"><span className="kp-bar-fill" /></span>
            <span className="kp-value">
                <span aria-hidden="true">{shown}</span>
                <span className="sr-only">{row.value}</span>
                <small>{row.unit}</small>
            </span>
        </li>
    );
}

function PairList({ title, icon, rows, inView, tone }: { title: string; icon: ReactNode; rows: Row[]; inView: boolean; tone: "warning" | "danger" }) {
    return (
        <div className="kp-group">
            <strong className="kp-title">{icon}{title}</strong>
            <ol className="kp-list">{rows.map((row, i) => <PairRow key={row.pair} row={row} index={i} inView={inView} tone={tone} />)}</ol>
        </div>
    );
}

/** Slowest and most-mistyped key pairs as animated bar lists (bars grow and values count up when scrolled into view). */
export default function KeyPairs({ totals, locale, info }: { totals: BigramTotals; locale: LearnLocale; info?: ReactNode }) {
    const { slow, errors } = rankBigrams(totals);
    const [ref, inView] = useInView<HTMLDivElement>();
    const maxMs = Math.max(1, ...slow.map(s => s.avgMs ?? 0));
    // Delay bars are relative to the slowest pair; error bars use the real error rate (min 4% so a sliver stays visible).
    const slowRows: Row[] = slow.map((s: BigramStat) => ({ pair: s.pair, value: Math.round(s.avgMs!), unit: "ms", fill: (s.avgMs ?? 0) / maxMs }));
    const errorRows: Row[] = errors.map((s: BigramStat) => ({ pair: s.pair, value: Math.round(s.errorRate), unit: "%", fill: Math.max(0.04, s.errorRate / 100) }));
    return (
        <Card>
            <Card.Header>
                <div className="res-card-head"><Card.Title>{tr(locale, "Key pairs", "Tastenpaare")}</Card.Title>{info}</div>
                <Card.Description>{tr(locale, "Two consecutive keys, ranked by delay or error rate.", "Zwei aufeinanderfolgende Tasten, sortiert nach Verzögerung oder Fehlerrate.")}</Card.Description>
            </Card.Header>
            <Card.Content>
                <div ref={ref} className="kp" data-inview={inView ? "true" : undefined}>
                    {slowRows.length > 0 && <PairList title={tr(locale, "Slowest pairs", "Langsamste Paare")} icon={<Gauge size={15} aria-hidden="true" />} rows={slowRows} inView={inView} tone="warning" />}
                    {errorRows.length > 0 && <PairList title={tr(locale, "Most errors", "Häufigste Fehler")} icon={<TriangleAlert size={15} aria-hidden="true" />} rows={errorRows} inView={inView} tone="danger" />}
                    {!slowRows.length && !errorRows.length && <p className="analytics-empty">{tr(locale, "Keep practising to collect enough samples.", "Übe weiter, um genügend Daten zu sammeln.")}</p>}
                </div>
            </Card.Content>
        </Card>
    );
}
