import { SLOT_MS, activeAt, buildSchedule, dayKey, msToNextSlot, withUtm } from "./sponsorRotation";
import type { Sponsor } from "./sponsors";

/** Same vocabulary as SponsorCarousel. secondary = rule lines either side (default), primary = accent pill, outline = bordered pill, ghost = text only. */
export type SponsorStripVariant = "primary" | "secondary" | "outline" | "ghost";
export const SPONSOR_STRIP_VARIANTS: readonly SponsorStripVariant[] = ["primary", "secondary", "outline", "ghost"];

interface Options {
    slot?: string;
    label?: string;
    interval?: number;
    variant?: SponsorStripVariant;
    /** Show the "ninjatype ×" co-brand before the sponsor name (default true). Host attribute: data-cobrand="false". */
    cobrand?: boolean;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function infoIcon(size: number, className?: string): SVGElement {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    for (const [tag, attrs] of [["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M12 16v-4" }], ["path", { d: "M12 8h.01" }]] as const) {
        const n = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        svg.append(n);
    }
    return svg;
}

/** Same glyph as HeroUI's ExternalLinkIcon (Link.Icon), so every ↗ in the kit matches. */
function externalIcon(className: string, size = 9): SVGElement {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 7 7");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", className);
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M1.20592 6.84333L0.379822 6.01723L4.52594 1.8672H1.37819L1.38601 0.731812H6.48742V5.83714H5.34421L5.35203 2.6933L1.20592 6.84333Z");
    path.setAttribute("fill", "currentColor");
    svg.append(path);
    return svg;
}

/** lucide ArrowUpRight, as on the SponsorCarousel link card. */
function arrowIcon(className: string): SVGElement {
    const svg = document.createElementNS(SVG_NS, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: className })) svg.setAttribute(k, v);
    for (const d of ["M7 7h10v10", "M7 17 17 7"]) {
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", d);
        svg.append(path);
    }
    return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
}

function externalAttrs(a: HTMLAnchorElement, href: string) {
    a.href = href;
    a.target = "_blank";
    a.rel = "sponsored nofollow noopener noreferrer";
}

function buildItem(s: Sponsor, o: Required<Omit<Options, "variant">>): HTMLElement {
    const href = withUtm(s.url, o.slot);
    const item = el("div", "fss-item");

    const link = el("a", "fss-link");
    externalAttrs(link, href);
    link.setAttribute("aria-label", `${o.label}: ${o.cobrand ? "ninjatype × " : ""}${s.name}${s.description ? `. ${s.description}` : ""}`);
    const brand = el("span", "fss-brand");
    const x = el("span", undefined, "×");
    x.setAttribute("aria-hidden", "true");
    if (o.cobrand) brand.append("ninjatype ", x, " ");
    brand.append(el("strong", undefined, s.name));
    link.append(infoIcon(14), brand, externalIcon("fss-ext"));

    // Hover card: the kit's link card (<a class="card-link"><Card>), same anatomy as SponsorCarousel.
    const tip = el("div", "fss-tip");
    tip.setAttribute("aria-hidden", "true");
    const card = el("a", "card-link fss-card");
    externalAttrs(card, href);
    card.tabIndex = -1;
    const surface = el("div", "card card--default fss-surface");
    if (s.logo) {
        const img = el("img", "spc-logo");
        img.src = s.logo; img.alt = ""; img.width = 32; img.height = 32;
        surface.append(img);
    } else {
        const mono = el("span", "spc-logo spc-mono", s.name.charAt(0));
        mono.setAttribute("aria-hidden", "true");
        surface.append(mono);
    }
    const head = el("div", "card__header spc-head");
    head.append(el("span", "spc-label", o.label), el("strong", "card__title spc-title", s.name));
    if (s.description) head.append(el("span", "card__description", s.description));
    surface.append(head, arrowIcon("card-link-arrow spc-arrow"));
    card.append(surface);
    tip.append(card);

    item.append(link, tip);
    return item;
}

/**
 * Renders the footer sponsor strip into `host` and starts the rotation: autoplay,
 * pause on hover/focus/touch/hidden tab, start sponsor moves every 15 minutes.
 * Returns a cleanup function. An empty list leaves the host hidden.
 */
export function mountSponsorStrip(host: HTMLElement, sponsors: Sponsor[], options: Options = {}): () => void {
    const o = { slot: "footer", label: "Sponsored", interval: SLOT_MS, ...options, cobrand: options.cobrand ?? host.dataset.cobrand !== "false" };
    host.replaceChildren();
    host.hidden = sponsors.length === 0;
    // Variant: an explicit option wins over a `fss--<variant>` class already on the host.
    if (options.variant) {
        SPONSOR_STRIP_VARIANTS.forEach(v => host.classList.remove(`fss--${v}`));
        host.classList.add(`fss--${options.variant}`);
    }
    if (sponsors.length === 0) return () => {};

    host.setAttribute("role", "complementary");
    host.setAttribute("aria-label", o.label);
    const items = sponsors.map(s => buildItem(s, o));
    host.append(...items);

    // Wall-clock schedule: everyone sees the same sponsor at the same moment (see lib/sponsorRotation).
    const schedule = buildSchedule(sponsors, dayKey());
    let index = activeAt(schedule, Date.now(), o.interval);
    let paused = false;
    let timer: number | undefined;
    let touch: number | undefined;
    const cleanups: (() => void)[] = [];

    const show = () => items.forEach((item, i) => {
        const on = i === index;
        item.dataset.active = String(on);
        item.setAttribute("aria-hidden", String(!on));
        item.querySelector<HTMLElement>(".fss-link")!.tabIndex = on ? 0 : -1;
    });
    const stop = () => { window.clearTimeout(timer); timer = undefined; };
    // Wakes at each slot boundary and follows the clock. While paused or hidden it holds the current sponsor.
    const arm = () => {
        stop();
        if (items.length < 2 || paused || document.hidden) return;
        timer = window.setTimeout(() => { index = activeAt(schedule, Date.now(), o.interval); show(); arm(); }, msToNextSlot(Date.now(), o.interval));
    };
    const pause = (v: boolean) => { paused = v; arm(); };
    const on = (t: EventTarget, e: string, fn: EventListener) => { t.addEventListener(e, fn); cleanups.push(() => t.removeEventListener(e, fn)); };
    const onVisible = () => { if (!document.hidden && !paused) { index = activeAt(schedule, Date.now(), o.interval); show(); } arm(); };

    on(host, "mouseenter", () => pause(true));
    on(host, "mouseleave", () => pause(false));
    on(host, "focusin", () => pause(true));
    on(host, "focusout", () => pause(false));
    on(host, "touchstart", () => { pause(true); window.clearTimeout(touch); touch = window.setTimeout(() => pause(false), 8000); });
    on(document, "visibilitychange", onVisible);
    show();
    arm();

    return () => { stop(); window.clearTimeout(touch); cleanups.forEach(fn => fn()); host.replaceChildren(); host.hidden = true; };
}
