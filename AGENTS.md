# AGENTS.md — NinjaType

Guidance for AI coding agents (and humans) working in this repo. Read it before changing UI, metadata, or locale content. Keep it current: when a rule changes, change it here in the same PR.

- **Stack:** Astro 5 (static output, `trailingSlash: "always"`), React 19 islands, HeroUI v3 (`@heroui/react`, `@heroui/styles`), Tailwind CSS v4, nanostores, Cloudflare Pages (+ a multiplayer worker in `workers/`).
- **Package manager:** `bun`. Do not add a second lockfile.
- **Live reference for the UI kit:** the `/components/` page (`src/pages/components.astro`, `src/components/ui/ComponentsShowcase.tsx`). It is `noindex`. Add new shared components there.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `bun run dev` (http://127.0.0.1:4347) |
| Production build | `bun run build` (also generates the sitemap) |
| Type / Astro check | `bun run check` (`astro check`) or `npx tsc --noEmit -p .` |
| Unit tests | `bun test src` |
| SEO validation (needs a build in `dist/`) | `bun run check:seo` and `node scripts/check-alternative-pages.mjs` |
| Web Stories validation | `bun run check:stories` |

A change is **not done** until build, type check, tests, and (for any page/metadata change) `check:seo` pass. Do not leave the build broken; if another in-progress change breaks it, say so rather than hiding it.

Checking Pro gates locally: under `astro dev`, use the draggable "Dev tier" panel (bottom-left; Real / Guest / Free / Pro, `src/components/dev/DevTierSwitch.tsx`) or add `?tier=guest|free|pro` to any URL (kept for the tab; `?tier=off` resets). It fakes the account and switches every `FEATURES` flag on in the browser (`src/lib/devTier.ts`); production builds ignore it. Server-rendered markup still uses the real flags, so expect hydration warnings in dev.

Note on dev: `astro dev` logs "Invalid hook call" during SSR. This pre-dates the UI kit and is not a regression; judge UI work from the production build/preview.

## Scope exclusions

Unless a task explicitly includes them, do **not** restyle or refactor: `/lp/*` (comparison landing pages), `/hacker-typer/*`, `/stories/*` (Web Stories). They have their own layouts and validation scripts.

---

## 1. Styling conventions

### 1.1 Principles

1. **Theme-only colors.** Every color comes from the active theme variables (`public/themes/*.css`): `--bg-color`, `--alt-bg-color`, `--main-color`, `--text-color`, `--sub-text-color`, `--sub-alt-text-color`, `--error-color`, `--success-color`, `--star-yellow`. Never hard-code hex/rgb in components or CSS (brand logos such as Gmail/Cloudflare marks are the only exception). Derive tints with `color-mix(in srgb, var(--x) N%, var(--y))`.
2. **HeroUI tokens are mapped to the theme** in `src/styles/global.css` (`--accent`, `--surface`, `--border`, `--foreground`, …). HeroUI components therefore follow the theme automatically — don't re-theme them.
   **Every theme has a light and a dark variant.** Palettes live in `src/constants/themePalettes.ts`; `bun run themes` generates `public/themes/*.css` and `src/constants/themeSwatches.ts` (never edit those by hand — a test fails when they are stale). `<html data-theme="light|dark">` picks the variant: set before paint in `CommonHead.astro` from the stored Light/Dark/System choice (`$colorMode`, `lib/colorMode.ts`; unset = the theme's native mode). The global.css token blocks follow HeroUI's default theme: background < surface < surface-secondary/tertiary, borderless fields (`--field-background`), shadows only in light mode, `--radius: .5rem`, `--field-radius: .75rem`. Light palettes make `altBg` (surface) the brightest layer. New styles must work in both modes: use the tokens (`--surface`, `--field-background`, `--border`, `--surface-shadow`) instead of mixing with `black`/`white`.
3. **Reuse before you build.** Pick components in this order: (1) the shared kit in `src/components/ui/` (§1.2), (2) a HeroUI v3 component from `@heroui/react` (§1.2 "HeroUI v3 components"), (3) only then custom markup — and if it is reusable, add it to the kit and the `/components/` showcase. Never style `Button`, `<a>`, `<details>`, `<dialog>`, `<input>`, `<select>` or tooltips by hand.
4. **Keyboard identity.** Interactive controls look like keycaps: monospace label, 1px border, **3px bottom border**, 6px radius, pressed state drops 2px. This matches the typing keyboard.
5. **Mobile first-class.** Every change must work at 390px wide. No horizontal page scroll; stack or wrap groups; keep tap targets ≥ 36–40px.
6. **Accessibility.** Icon-only controls need `aria-label`; tooltips name icon-only controls but never carry essential info; status is never color-only (a text label accompanies the chip color); keep visible focus rings (`outline: 2px solid var(--main-color)`); respect `prefers-reduced-motion` for animation.

### 1.2 Shared UI kit — `src/components/ui/`

The `/components/` page (`src/pages/components.astro` → `src/components/ui/ComponentsShowcase.tsx`, demo forms in `FormDemos.tsx`) is the **source of truth for how each component looks and which props to use** — every demo shows its code snippet. Before building UI, open it (production preview: `/components/`) and copy the matching pattern. When you add or change a shared component or variant, add/update its demo in the same change. Showcase demos follow one pattern: `Demo` with `title` + `code`, notes as `<p className="cmp-note">`, inline captions `cmp-text`, spacing via `cmp-stack`/`cmp-stack--tight`/`cmp-row` (no inline `style`), variant names via `variantLabel()` (`ui/showcaseLabels.ts`), and kit components over raw HeroUI where a wrapper exists (e.g. `KeyProgress`, not `ProgressBar`); `ui/showcase.test.ts` enforces this.

| Need | Use | Notes |
| --- | --- | --- |
| Action button | `KeyButton` | `variant`: `primary` (accent), `secondary` (default), `ghost`, `success`, `warning`, `danger` (failed/destructive); `tone` (`success`/`warning`/`danger`) colours a ghost key; `isActive` = filled/selected (filled with the tone); `isIconOnly` = square key; `size` sm/md/lg. Use `onPress`, not `onClick`. |
| Async action (save, sync, copy) | `AsyncButton` | `onAction` returns a promise; shows a spinner + blocks repeat presses while pending, then a success/error result tooltip (`successMessage`, `errorMessage`) and a live-region announcement. Don't hand-roll loading states. |
| Navigation link that looks like a button | `KeyLink` | A real `<a>`; same props as `KeyButton` for look. Use for navigation, `KeyButton` for actions. |
| Text link | `TextLink` | `variant`: `accent` (default), `muted` (footers/lists), `text`, `underline` (prose). Built on HeroUI `Link` + `Link.Icon`. `http(s)` links auto-open in a new tab with ↗; add the ↗ to any other link with `showAnchorIcon`. |
| Filter / view switch (period, test mode, chart metric, rows per page) | `FilterTabs` (`ui/FilterTabs.tsx`) | HeroUI `Tabs` without panels: `items` `[{ id, label }]`, `selectedKey`, `onSelectionChange`, `size` md/sm (sm in card headers), `variant` primary (pill track) / secondary (underline), `fullWidth`. Never wraps — scrolls sideways on narrow screens and keeps the selected tab in view. Always give `aria-label`/`aria-labelledby`. |
| Segmented / toggle choices | HeroUI `ToggleButtonGroup` + `ToggleButton` with classes `key-group` (group) and `key-btn key-btn--ghost` (items) | Single choice: `selectionMode="single" disallowEmptySelection`. The selected item fills automatically. Use `key-btn` (not `Button`). |
| Status / metadata label | HeroUI `Chip` (`size="sm"`, `variant="soft"`) | Colors map to meaning (below). |
| Tooltip | `Hint` (`InfoTip.tsx`) | Wrap the focusable control. `variant`/`tone`/`icon` (below), `shortcut`, `placement`, `showArrow` (default on). |
| Small anchored panel | `PopoverCard` (`InfoTip.tsx`) | HeroUI Popover: `trigger` (a `KeyButton`), `title`, body, optional `footer` actions; `variant`/`tone`/`icon`. |
| Explanatory text ("How X works") | `InfoTip` | Popover containing a mini `Alert`; takes `variant`/`tone`. |
| Inline message | `Notice` | HeroUI Alert: `tone`, `variant`, `title`, `icon` (`true` = HeroUI status icon, node, `false`), `actions`, `onClose` (HeroUI CloseButton), `role`. Don't style raw `Alert`s. |
| FAQ / help | `FaqList`, `FaqSection`, `HelpTrigger`, `LinkAccordion` (`Faq.tsx`) | `FaqList variant` primary/secondary (default)/outline/ghost, `numbered`, `openFirst`, per-entry `guideHref` + `guideLabel` ("Read the guide" link); `FaqSection` adds `countLabel`, `toggleLabels` (expand/collapse all; pass locale strings). `HelpTrigger floating` pins the round "?" key; it hides while typing. |
| Sponsor slots | `SponsorCarousel`; footer strip `.fss` (`lib/sponsorStrip.ts`) | `variant` primary/secondary (default)/outline/ghost (strip: `fss--<variant>` class or `variant` option; `data-cobrand="false"` / `cobrand: false` drops "ninjatype ×"). Carousel slides are link cards (`card-link` + HeroUI `Card`) with the optional `image` (product, 4:3) from `sponsor.json`, position dots and a slot-progress line. ↗ uses HeroUI `ExternalLinkIcon`/lucide `ArrowUpRight`, never a text glyph. |
| Forms with validation | `useZodForm` (`hooks/useZodForm.ts`) + `KitForm`, `FormTextField`, `FormCheckbox`, `FormErrorSummary`, `FormSubmit` (`Form.tsx`); rules in `lib/formValidation.ts` (`formRules()`, `FormSubmitError`) | Schema = `z.object(...)` (cross-field: `.refine(...r.passwordsMatch)`). Validate on blur, live after an error/submit; failed submit shows the summary and focuses the first invalid field. Throw `FormSubmitError(message, fieldErrors)` for server errors. Pass translated `RuleMessages`/labels on locale pages. |
| Modal / confirm dialog | HeroUI `Modal` + `useOverlayState`, opened from a `KeyButton` | Compound API `Modal.Backdrop` (`variant` opaque/blur/transparent, `isDismissable`, `isKeyboardDismissDisabled`) → `Modal.Container` (`size` xs–lg/full/cover, `placement` auto/top/center/bottom, `scroll` inside/outside) → `Modal.Dialog` → `Header`/`Icon`/`Heading`/`Body`/`Footer`/`CloseTrigger`. Tone the icon with `modal-tone modal-tone--<tone>`; footer keys are `KeyButton`s (`danger` confirm for destructive actions). Demos: `/components/#modals` (`ModalDemos.tsx`). |
| Select / password / file / text area | `SelectField`, `PasswordField`, `FileKey` (`Fields.tsx`); HeroUI `TextField` + `TextArea` | `SelectField` = labelled Select with `[id, label]` options or `{ id, label, icon, end, textValue }` objects (icon per option, trailing badge such as `ProBadge`), `startIcon` (trigger icon), `hideLabel` (sr-only label for compact toolbars) — never a native `<select>`; `PasswordField` = controlled password input with the show/hide key (works without `useZodForm`); `FileKey` = `KeyButton` that opens the file picker (`accept`, `onSelect(files)`). |
| Loading / progress / headings | `LoadingRow`, `KeyProgress`, `CardHeading` (`Feedback.tsx`) | `LoadingRow` = spinner + text status line; `KeyProgress` = HeroUI `ProgressBar` with `tone` accent/success/warning/danger (always give a `label`); `CardHeading level={2}` renders `Card.Title` as an h2/h3/h4. |
| Confirm / compact disclosure | `ConfirmDialog`, `PassageAccordion` | `ConfirmDialog` replaces `window.confirm` (`tone` danger/primary); `PassageAccordion` = one-item collapsed accordion for "View passage"-style text. |
| Switches, inputs, accordions | HeroUI `Switch`, `TextField`/`Input`, `Accordion` | Compose with the compound API. No `HeroUIProvider` (v3). |
| Page title block | `PageHeader` (`ui/PageHeader.tsx`) | Every page's H1: `title`, `eyebrow`, `lede`, `actions`, `aside`, `size` lg (default) / md (compact in-app state). Bold accent H1 (`clamp(2rem, 1rem + 3vw, 3rem)`, weight 600) as on /training/ and /multiplayer-typing-race/. Never hand-style a page `<h1>`. Renders statically from `.astro` (no `client:*` needed); from `.astro`, pass JSX `eyebrow`/`lede`/`actions`/`aside` as named slots (`<Chip slot="eyebrow">`, `<Fragment slot="actions">`), strings as props. |
| Video | `YouTubeEmbed` | Click-to-load, `youtube-nocookie.com`. |
| Pro marker | `ProBadge`, `ProGate`, `useIsPro` (`ProBadge.tsx`) | `ProGate` pins the ★ PRO pill to a control's corner (decorative — put "Pro" in the label/`aria-label`); hide it for Pro users. |
| Pro-gated feature | `ProUpgradeLink`, `ProLockPreview`, `ProLock` (`ProLock.tsx`); `ProNudge` | `ProLock` shows a **sample** preview + upgrade key when locked (never pass real data to `preview`); `ProNudge` is the one-per-session dismissible upgrade hint. All take `feature` (`ProFeature`) and `locale`. |
| Cards / metrics | HeroUI `Card`; `MetricCard` (`components/analytics/MetricCard.tsx`); link cards `card-link`, empty states `card-empty` | `Card` compound API (`Card.Header/Title/Description/Content/Footer`), `variant` default/secondary/tertiary/transparent for depth — no hand-made borders/shadows. Metric tone: `success`, `primary`, `warning`, `error`. Give each stats card an ⓘ explaining what it shows and how to read it: `MetricCard info="…"`, or `CardInfo` (icon-only `InfoTip`) after a `Card.Title` in `.res-card-head`. |

**Overlay & message variants** (`tone.tsx`, styles `.ov*` in `ui.css`): `variant` = surface strength — `primary` (solid tone fill), `secondary` (default, tinted), `outline` (border only), `ghost` (tint, no border); `tone` = meaning — `neutral`, `accent`, `success`, `warning`, `danger` (same semantics as chips, §1.3). Variants differ by fill *and* border so they keep contrast on every card surface and in mono themes. Shared by `Hint`, `PopoverCard`, `InfoTip`, `Notice`. No thick side stripes on alerts.

**HeroUI v3 components** (already themed; use them directly when the kit has no wrapper): `Chip`, `Kbd` (`Kbd.Content`; key hints), `Tabs`, `Switch`, `ProgressBar`, `Spinner`, `TextField` + `Label` + `Input`, `Checkbox`, `Form`, `Accordion`, `Modal`, `Popover`, `Tooltip` (via `Hint`/`PopoverCard`), `Avatar`, `Separator`, `Skeleton` (loading placeholders), `ColorSwatch`, `ToggleButtonGroup`/`ToggleButton`, `Link`, `Alert` (via `Notice`), `Card`. Rules:
- v3 uses **compound components** (`Modal.Header`, `Card.Title`, `Tabs.List`/`Tabs.Tab`, …) and React Aria props (`onPress`, `isDisabled`, `isSelected`, `onSelectionChange`). There is no `HeroUIProvider` and no v2 props (`classNames`, `radius`, `onClick` on buttons).
- Look up the API before using a component you haven't used here: the `heroui-react` skill or the `mcp__heroui_react` docs server. Don't guess from v2 docs.
- Don't re-theme HeroUI with hard-coded colors; tokens in `src/styles/global.css` already map it to the theme. Adjust with kit classes or doubled-class overrides (§1.4).

Import `@/styles/ui.css` from any component that uses `key-*` classes (the kit components already do).

### 1.3 Chip color semantics

`success` = done / good / practised today · `warning` = needs attention / not yet / at risk · `danger` = error / weak · `accent` = recommended / current · default = neutral metadata. Key ratings (key-delay map): **Great → success, Good → accent, Okay → warning, Weak → danger** (`keyStatus()` in `lib/keypressStats.ts`).

### 1.4 CSS organization

| File | Purpose |
| --- | --- |
| `src/styles/ui.css` | The kit: keycaps, `key-group`, text links, FAQ block, footer, toolbar, tooltips, YouTube embed. **Put shared styles here.** |
| `src/styles/results.css` | Result/metric cards (shared by the results page and `/history/`). |
| `src/styles/history.css` | `/history/` layout (filters, overview, progress chart, attempts table/cards); also used by the teacher student view. |
| `src/styles/advertise.css`, `components-page.css`, `learn.css`, `blog.css`, `static-pages.css`, `online.css`/`shadow-race.css`/`multiplayer.css`, … | Page-specific styles. |
| `src/styles/global.css` | Base, HeroUI token mapping, header/navbar layout. Avoid adding page styling here. |

Rules:
- **Prefix page/component classes** (`adv-`, `res-`, `faq-block`, …). Generic names collide with legacy global CSS — e.g. the old global `.faq-section` is `position: fixed`; the kit uses `faq-block` for that reason. Grep `src/styles/` before naming a class.
- **Legacy `.btn`**, `.icon-btn`, `.large-btn` and the old `button` resets in `multiplayer.css`/`learn.css` still exist. New UI must not use them; when a legacy rule fights a kit component, scope or delete the legacy rule (see the `:where(:not(…, .key-btn, .accordion__trigger))` exclusion in `multiplayer.css`).
- **HeroUI class names differ from what you expect** (e.g. `toggle-button-group`, not `button-group`). Inspect the rendered DOM before writing overrides. Use doubled-class specificity (`.key-btn.key-btn`) to beat HeroUI defaults instead of `!important`.
- Remove dead CSS when you replace a component; don't leave old rules "just in case".

### 1.5 Astro + React gotchas

- Passing `class` to a React component from `.astro` is **ignored** — use `className`.
- A React component without a `client:*` directive renders HTML but **does not hydrate** (fine for static `KeyLink`/`TextLink`/`Chip`; wrong for anything with state).
- Use `client:visible` for below-the-fold islands (FAQs, accordions), `client:load` for first-paint interactivity.
- Anything reading `localStorage` (theme, config, history) must read **after mount** (`useState(null)` + `useEffect`) so server and client markup match.
- Icons: `lucide-react` for UI icons, `~icons/<set>/<name>` (unplugin-icons, bundled) for brand/color logos. Don't fetch icons at runtime.

### 1.6 Page layouts

Content width is 960px (`max-width: 960px; margin: 0 auto`) with `3rem` between sections; headers/footers come from `Header.astro` / `Footer.tsx` — never re-implement them. Every page opens with `PageHeader` (§1.2). Four layouts: **tool page** (full-width workspace), **information page** (title, lede, section cards), **marketing page** (hero, stats row, cards, FAQ), **article page** (sidebar + prose). Static markdown pages share `StaticPage.astro`.

### 1.7 Verifying UI work

Check the production build, not dev: `bun run build && npx astro preview --port 4399`, then screenshot at **1280px and 390px** (headless Chromium via `puppeteer-core` works; the words API needs the trailing-slash path, `/api/words/<dict>/`, under preview). Look at the real states — idle, active, disabled, empty, error — not just the first render. Stray `shot.tmp.mjs`-style scripts must be deleted before finishing.

---

## 2. SEO rules

Source of truth: `plan/ninjatype-seo-implementation.md`, `astro-seo-implementation-plan.md`, `research/seo-audit-2026-10-25/audit.md`, and the validators `scripts/check-seo.mjs` + `scripts/check-alternative-pages.mjs`. These rules mirror what those scripts assert — if you change a rule, change the script too.

### 2.1 Every indexable page

- **Metadata comes from `BaseLayout` → `SEO.astro`.** Always pass `title`, `description`, `canonical`. Don't hand-write `<title>`/meta tags.
- **Title:** must contain "NinjaType", ≤ 65 characters, descriptive of the search intent, **unique** site-wide.
- **Description:** 100–170 characters, useful (not keyword stuffing), **unique** site-wide.
- **Canonical:** exactly one, absolute `https://www.ninjatype.com/<path>/` — HTTPS, `www`, **trailing slash**, no query/hash. `og:url` and `twitter:url` equal the canonical; `og:title`/`og:description` equal the page title/description.
- **Social image:** `/images/og-image.png` (1200×630) unless the page has its own 1200×630 image; `og:image:width/height` set; `twitter:image` matches.
- **One `<h1>` per page**, and it names the page's intent (typing pages mention "typing"; Hacker Typer pages mention "Hacker Typer").
- **Indexability:** utility/state pages (`/share`, `/components`, `/history`, `/settings`, `/multiplayer` and `/online` redirects, error states) are `noindex` and **excluded from the sitemap** (filter in `astro.config.mjs`). Never `noindex` a page that is meant to rank.
- **Internal links:** root-relative, with trailing slash, never to moved routes (`/online/`, `/multiplayer/` → use `/ghost-race/`, `/multiplayer-typing-race/`). Every internal link must resolve in `dist/`. Don't link to competitor domains from `/lp/` pages.
- **Assets:** local fonts only (no render-blocking `fonts.googleapis.com` CSS); images have `alt` text and explicit dimensions or aspect ratio.

### 2.2 Structured data (`src/lib/schema-templates.ts`)

Build with `createSchemaGraph(...)`. Per page type:

| Page | Required nodes (exactly one each) |
| --- | --- |
| App pages (`/`, `/learn/`, `/ghost-race/`, `/multiplayer-typing-race/`, `/hacker-typer/`) | `Organization`, `WebSite`, `WebPage`, `WebApplication`, `FAQPage` |
| `/lp/*` alternative pages | `Organization`, `WebSite`, `WebPage`, `FAQPage`, `BreadcrumbList` |
| Blog posts | `BlogPosting` + `BreadcrumbList`; blog index uses `Blog` |

- **FAQ schema must match visible content.** Every FAQ question and answer in the JSON-LD must appear in the initial rendered HTML (collapsed accordion panels count; client-only rendering does not).
- **No invented data:** never emit `aggregateRating`/`review`; no claims you can't verify. Use the production domain `https://www.ninjatype.com` everywhere (no bare `https://ninjatype.com`).
- `WebApplication.url` equals the page's canonical URL.

### 2.3 Content rules

- **Honest comparisons.** Competitor claims must be verifiable; follow the verification checklist in `plan/ninjatype-seo-implementation.md` and `research/competitors-*`. If a site couldn't be verified (e.g. blocked by the corporate proxy), don't reference it on a published page.
- **Intent-matched pages.** One primary keyword intent per page; answer it above the fold. Titles/H1s use the researched phrasing (see `research/typing-keywords-*`, `research/hacker-typer-keywords-*`).
- **Sponsored content** (advertising, reviews) is clearly labelled as sponsored and links with appropriate `rel`.
- **Blog:** each post needs `title`, `description`, `publishDate`, `category`, `readTime`, `tags`, `app` (maps to a guide group in `lib/guideApps.ts`), and an image; related-guide links via `TrainingGuides`.

### 2.4 Crawling, feeds, performance

- `robots.txt` must reference `https://www.ninjatype.com/sitemap-index.xml` and keep `Allow: /api/words/` (word lists must stay crawlable for rendering).
- RSS (`rss.xml`) uses the production host and its XSL stylesheet; `llms.txt`/`llms-full.txt` stay in sync with major content changes (`src/lib/llms.ts`).
- Performance budget: Lighthouse ≥ 90 across categories (`lighthouserc.cjs`). Lazy-load below-the-fold media (use click-to-load embeds), avoid large client bundles on content pages, keep analytics behind Partytown.
- **Security headers / CSP** live in `public/_headers`. Adding a third-party origin (iframe, script, font, image host) requires adding it to the right CSP directive in the same change (e.g. `frame-src` for YouTube).

### 2.5 Validate before finishing

```sh
bun run build
bun run check:seo
node scripts/check-alternative-pages.mjs   # when /lp pages changed
bun run check:stories                      # when Web Stories changed
```

---

## 3. Internationalization (i18n) rules

Full plan: `plan/international-expansion.md` (architecture, route table, rollout order, **implementation status** — read it first). Research: `research/international-keywords-2026-11-21/analysis.md` (keyword bands, markets) and **`deep-dive.md`** (live data with corrections — it overrides `analysis.md` where they differ). Re-runnable harvest scripts: `scripts/research-i18n-harvest-suggest.mjs`, `scripts/research-i18n-harvest-trends.mjs`.

**Implementation skill:** for any new locale or localized page, app feature, or navbar language change, follow the project skill `.agents/skills/ninjatype-i18n/SKILL.md` (phase gates, file-by-file steps, the `/de/` reference implementation, gotchas, and validation). Use it instead of re-deriving the steps from the German code.

### 3.1 Architecture

- **English stays at the root** (`prefixDefaultLocale: false`) so existing rankings are untouched. Other locales live under `src/pages/<locale>/…`.
- Configured locales (`astro.config.mjs`): `en, de, fr, it, nl, no, da, sv, ja, ar`. Only those listed as done in the plan's *Implementation status* actually ship; don't create a locale folder for an unstarted market.
- **Phases:** A = localized landing/content/blog/comparison pages (app UI still English); B = localized app (UI strings, locale word list, locale keyboard layout); C = special input modes (Japanese romaji→kana, Arabic RTL). Don't build Phase B for a locale until Search Console shows the locale has traffic.
- Reuse existing templates: `src/layouts/LocaleLayout.astro` + `src/i18n/<locale>.ts` strings, per-locale content collections (`blog-de`, `blog-fr`, … in `src/content.config.ts`), and the existing `/lp/` pattern. Copy the German implementation for new locales.
- Locale-aware app code uses `src/lib/appLocale.ts` (`tr()`, `LearnLocale`, `clientLocale()`, locale routes — lightweight, import it from islands) and `src/lib/learnLocale.ts` (lesson data, keyboard layouts) with a `locale` prop on `FingerSelection`/`FingerPractice`/`FingerCard`/`KeySelector`/`LessonKeyboard`; client stores derive locale from the URL (`clientLocale()`). English behavior must remain byte-identical.
- App string tables (`src/i18n/app-<l>.ts`) never go into client bundles: `src/lib/appStringsServer.ts` registers them on the server and `BaseLayout` embeds only the page locale's table (`#nt-app-strings`). Import `appStringsServer` only from Astro frontmatter or tests; register a new locale's table there.

### 3.2 Routes and slugs

- **Slugs follow the locale's keyword, not the English slug** (that is the ranking asset): e.g. `/de/tippgeschwindigkeitstest/`, `/de/tippen-lernen/`, `/fr/test-de-vitesse-de-frappe/`. Canonical route table: plan §2.
- Japanese and Arabic slugs stay latinized (romaji / `typing-test`); the H1/title carries the native script.
- Each locale has: home, typing-test keyword page, learn keyword page, blog index + posts, comparison (`/lp/`) pages, 404. Trailing slashes everywhere.

### 3.3 hreflang and SEO per locale

- Every localized page declares the **full alternate set** via the `alternates` prop (`LocaleLayout` does this) **including `x-default` → English**; the English counterpart must declare the reverse alternate. Alternates must be reciprocal or Google ignores them.
- English pages emit `en`, `en-US`, `en-GB`, `en-CA`, `en-AU`, `en-NZ`, `en-SG` + `x-default` pointing at the same English URL — **no duplicate English trees**. French also tags `fr-CA`/`fr-CH` where noted in the plan.
- Per locale: `<html lang>` and `og:locale` set (`OG_LOCALES`), unique localized title/description (same length limits as §2.1), localized `WebPage`/`FAQPage` schema, internal links stay inside the locale tree, sitemap picks pages up via the sitemap i18n config.
- `scripts/check-seo.mjs` and the link checker must still pass with locale pages (one H1, resolving links, one canonical).

### 3.4 Content rules (from the research — these are verified corrections)

- **Native phrasing and native metrics.** Use the market's real search vocabulary and show native metrics: German **Anschläge pro Minute (APM)**, Japanese **KPM** (+ 文字/秒), French mots/minute + caractères.
- **Avoid contaminated terms:** German *schreibgeschwindigkeit* alone (SSD/HDD speeds) and *Tippspiel(e)* alone (football pools); French *vitesse de frappe* alone (football shot speed) → add "au clavier"; Swedish/Danish/Norwegian *blindskrift* = **Braille** — use *tangentbordsträning* (SV), *maskinskrivning* (DA), *skrivetest* (NO).
- **Italy is a certification market** (ATA/EIPASS). Frame Italian content as free exam practice; **never claim MIUR recognition**, and name EIPASS only after external verification.
- **Competitors:** only name one after verifying it (research marks blocked sites "verify externally"). Key Hero is English-only — not a French incumbent. 10FastFingers has no Norwegian interface (emphasise that gap in `/no/`).
- Keyword volumes in `analysis.md` are unverified bands — validate with Keyword Planner before investing in a locale.
- Write for the locale; don't machine-translate English pages 1:1. Blog starter titles per locale are in plan §5.

### 3.5 Localizing the app (Phase B)

- **Word lists:** `src/data/words-<locale>-1k.json` (top-1k frequency list, filtered to the locale alphabet), exposed at `/api/words/<locale>-1k/` and selectable in the dictionary setting; first-time visitors on a locale route default to it (`LocalePracticeInit`), returning users keep their saved choice.
- **Keyboard layouts:** locale layouts (`qwertzLayout`, `fingerKeys<Locale>`, `fingerLessons<Locale>`, `lessonDetails<Locale>`) rather than patching QWERTY. German: Y/Z swapped, ü/ö/ä/ß keys, A/Ö pinky anchors.
- **UI strings:** a strings layer for React islands (don't hard-code English in new shared components — accept labels as props so locale wrappers can supply translations). App chrome may remain English per phase; document it as a follow-up in the plan.
- **RTL (Arabic):** `dir="rtl"` on `<html>`, CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`) in new styles, optional mirrored keyboard visual. Prefer logical properties everywhere in the UI kit so RTL needs no rewrite.
- **Fonts:** confirm Latin-ext coverage for Nordic characters; add a JP font for `/ja/` and an Arabic font for `/ar/` (local, no external font CSS).
- **Japan:** romaji→kana input is a prerequisite for the app; marketing pages must mention KPM; market the multiplayer race as 対戦型タイピングゲーム.

### 3.6 Privacy / consent

EU/EEA, UK, CH, CA and AU visitors require **consent-gated analytics/ads before any monetization work** on those locales. Check `src/components/analytics` and the GTM setup against a CMP before launching a new market; no ad revenue claims without real data.

### 3.7 Web Stories and feeds per locale

Web Stories surface in Discover per country+language: translate/adapt the top performing stories per locale, use locale slugs (`/de/stories/<slug>/`), and write story text in the locale language. Per-locale RSS feeds are separate files (`rss-<locale>.xml`), never mixed into the English feed.

### 3.8 Checklist for a new locale page

1. Strings in `src/i18n/<locale>.ts`; page under `src/pages/<locale>/` using `LocaleLayout`.
2. Keyword-based slug; unique title/description within limits; one H1.
3. Reciprocal hreflang incl. `x-default`; reverse alternate added on the English page.
4. FAQ schema matches visible FAQ; localized breadcrumbs.
5. Internal links stay in-locale and resolve; CTAs point to the localized app screens.
6. `bun run build && bun run check:seo` pass; update `plan/international-expansion.md` → *Implementation status*.

---

## 4. Change workflow

Per `plan/plan-execution-process.md`: plan the actions for any unfinished plan step, keep new files modular (presentational logic in components, business logic in hooks/`lib/`), execute, then update `README.md`, mark the plan file, and bump the minor version (`bun run version:minor`) for plan-driven releases. Add or update tests under `src/**/*.test.ts(x)` for logic (`bun test src`).
