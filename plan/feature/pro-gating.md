# Pro gating: more reasons to upgrade

Status: Proposed. Not started.
**Prerequisite:** `plan/feature/free-account-gating.md` ships first. It creates `src/lib/entitlements.ts` (with `requires: "account"`) and `RequireAccount`; this plan extends them with `requires: "pro"`.
Supersedes the "Free stays free" list in `plan/pro-monetization.md` for the items below. That file, `src/components/account/proContent.ts`, the `/pro/` FAQ and the terms must be updated in the same release (see Phase 0).

## Goal

Add tangible Pro value without gating anything that ranks or that is the core typing loop. The basic test, lessons, races, multiplayer, sharing and local history stay free. Pro gates **depth, capacity and polish**.

## Principles

1. **Collect for everyone, reveal for Pro.** Stats data is always recorded, so upgrading shows existing data immediately and nothing is lost.
2. **Preview, don't hide.** Locked features render a blurred or sample state with a "Pro" badge (`ProBadge`/`ProGate`) and a link to `/pro/`.
3. **One source of truth.** All limits live in `src/lib/entitlements.ts`. Components never hard-code a limit.
4. **Server-enforce anything with a server.** Client gates are acceptable for display-only extras. Export is generated client-side from local data, so it is a client gate (accepted; the data is the user's own).
5. **Grandfather, don't take away.** Anything a user already created stays usable (see Migration).
6. **No SEO impact.** Gate inside tool pages only. `/`, `/learn/`, `/ghost-race/`, `/multiplayer-typing-race/` keep full server-rendered content; gated panels are client-rendered after mount.
7. **Theme-only colours, keycap styling, a11y.** Locked state needs a text label, not colour only; works at 390px.

## Phase 0: entitlements foundation (blocks everything)

- `src/lib/entitlements.ts` (created by the free-account plan; extend it here): typed `FEATURES` map `{ free, pro }` limits and `entitlement(feature, pro)`; `useEntitlement(feature)` hook built on `useIsPro()` (`src/components/ui/ProBadge.tsx`) and `$account`.
  - While `$account.status` is `loading` or `error`, **do not lock** (avoid flashing locks for paying users); treat as the previous unlocked state, then apply limits once resolved. Cached pro flag already exists (`cachePro` in `store/customThemes.ts`) and should seed the first render.
- `src/components/ui/ProLock.tsx`: wrapper that blurs children (`inert`, `aria-hidden`), overlays a keycap-styled unlock card ("Included with Pro" + `KeyLink href="/pro/"`). Add to `/components/` showcase.
- `src/lib/proNudge.ts`: dismissal and cooldown in localStorage, read after mount. Used for the history banner and end-of-test hint.
- Analytics events (via the existing analytics layer): `pro_lock_view`, `pro_lock_click`, `pro_checkout_start`, keyed by feature id.
- Copy: update `PRO_INCLUDES` / `FREE_FOREVER` in `src/components/account/proContent.ts`, `ProFeatures.tsx` cards, `/pro/` FAQ, `plan/pro-monetization.md`, `src/content/terms-of-service.md` if it lists free features, `README.md`, `src/lib/llms.ts` output.
- Free vs Pro comparison table on `/pro/` (static, no hydration).
- 7-day no-card trial: **not in this release** (follow-up, decided). Track as a separate plan; gating ships without it.

## Phase 1: feature gates

### 1. Advanced stats depth
- Free: WPM, accuracy, consistency, raw, characters, basic result and `LifetimeStats`.
- Pro: per-finger and hand breakdown (`AdvancedStatsView` finger section, `HandsChart.tsx`), bigram analysis (`lib/bigramStats.ts`, `store/bigramAnalytics.ts`), key-delay heatmap (`KeyAnalyticsHeatmap.tsx` in `KeyAnalyticsSection.tsx` and `SessionKeyAnalytics.tsx`).
- Implementation: wrap those sections in `ProLock`; give the locked view **sample data** (static fixture, labelled "Example") instead of blurring real numbers, so no real-data bypass via the DOM. Keep recording `session.advanced` for all users.
- Touches: `AdvancedStats.tsx`, `HistoryAdvancedStats.tsx`, `SessionResults.tsx`, `KeyAnalyticsSection.tsx`, `SessionKeyAnalytics.tsx`, online analytics containers.
- Teacher dashboard `StudentAnalytics.tsx` is out of scope (teacher tier).

### 2. History depth
- Guests (decided): no past attempts (sign-up prompt). Free accounts (decided): the last 4 weeks (28 days), no cap by count, via the shared `visibleWindow` in `src/lib/learn/historyWindow.ts` (defined in `free-account-gating.md`); older sessions show as a locked row. Pro: up to `MAX_HISTORY_SESSIONS` (1000), all time ranges, `HistoryFilters`, trends.
- **Do not delete or trim stored data for free users.** Keep storing up to 1000 locally; limit only what is displayed and what `analytics.ts` aggregates. Upgrading restores full history instantly. Add copy: "N older sessions are saved and unlock with Pro."
- Touches: `store/history.ts` (selector, not storage), `store/analytics.ts`, `HistoryFilters.tsx`, `HistoryTable.tsx`, `PerformanceHistoryTable.tsx`, `LifetimeStats.tsx`, `TIME_RANGES` in `constants/history.ts` (add per-range `pro` flag).
- **Free accounts keep backing up in the background (decision).** Requires a verified email, same as the free-account plan. Today `/api/sync` and `/api/learn-sync` return 402 `pro_required` for non-Pro users (`src/server/account/handler.ts`). Change `/api/sync` so a signed-in free user can **push** (upload) sessions and day stats, and **pull** returns only the free window (the last 28 days); Pro pulls the complete history to any device. Same rule as learn attempts in the free-account plan (decided). Free users who are signed in therefore lose nothing if they later upgrade.
  - Server: split `handleSync` in `src/server/account/sync.ts` by method/action; gate only `pull` on `getEntitlement(...).pro`. Keep `MAX_BATCH`/`MAX_SESSION_BYTES`; add a per-user row cap (proposal: 1000 sessions, matching `MAX_HISTORY_SESSIONS`) and prune oldest, to bound Turso storage.
  - Client: `store/historySync.ts` pushes for any signed-in user (needs sign-in, so this also nudges account creation), and pulls the tier's window (free: last 28 days, Pro: everything; a tier change re-pulls from the start). `HistorySyncControl.tsx` offers sync to any verified account; `/account/` shows "Backed up: N practice sessions and learn progress. Free accounts see the last 4 weeks; Pro sees everything."
  - Privacy: uploading free users' history needs a clear opt-in at sign-in (default on is a policy decision) and an update to `privacy-policy.md`; account deletion must already remove it (`clear`).
  - `/api/learn-sync` (lesson progress) follows the same rule (decided, see `free-account-gating.md`): verified free accounts upload everything (progress and attempts); the download returns all progress (stars, bests, key stats are never windowed) and only the last 28 days of attempts for free, everything for Pro. The stored document keeps every attempt (capped at 300 attempts and `MAX_LEARN_DOC_BYTES`). Unverified accounts get 403 `verify_required`.
  - Cancelled Pro users: data is kept and still backed up; the display window returns to the last 4 weeks.

### 3. Data export
- Pro: CSV and JSON export of sessions (and key stats) from `/history/`. New `src/lib/historyExport.ts` (pure, tested): column set, CSV escaping, formula-injection guard (prefix `=+-@`), ISO dates. Download via Blob; no server.
- Free: button visible with Pro badge linking to `/pro/`.
- Add `HistoryExportButton.tsx` next to `DeleteHistoryButton.tsx`.

### 4. Custom material limits
- Currently `MAX_MATERIALS = 20` (`src/lib/customMaterial.ts`). Free: 3 saved items. Pro: unlimited (keep a high safety cap, e.g. 500, for localStorage). Character cap per item stays 50,000.
- "Library" for Pro: search, tags/folders, sort, favourites in `MaterialLibrary.tsx`. Free sees basic list.
- Touches: `customMaterial.ts` (limit becomes a function of entitlement), `store/customMaterial.ts` add path, `MaterialEditor.tsx` (`limit` error copy), `MaterialLibrary.tsx` note text.
- Free limit is 3 (decided). Grandfather: users already over 3 keep all items and can use, edit and delete them; only **adding** is blocked at or above the limit.
- Syncing material across devices stays out of scope.

### 5. Strict and challenge modes (new feature)
- New config keys in `store/config.ts` (`configSchema`, `defaultConfig`): `stopOnError`, `accuracyLock` (fail below N% accuracy), `noBackspace`, and custom time/word count.
- Pro: all three modes and custom durations beyond `TEST_DURATIONS` / the preset word counts in `ConfigModeSettings.tsx` (custom value stepper or input with limits e.g. 5s to 1h, 5 to 1000 words).
- Enforcement in typing logic (`hooks/useTypedText.tsx`) and a result flag `strictMode` recorded on the session so history can filter.
- Free users can see the toggles with Pro badges. A saved Pro-only config reverts to defaults when not Pro (same pattern as `availableTheme`), but the saved value is preserved.
- Exclude hacker typer and learn lessons.
- Needs tests in `useTypedText` and config schema; Japanese romaji and Arabic modes must be checked for compatibility.

### 6. Pro themes
- Decision: keep **3 free themes** (`amoled`, `oneDark`, `githubDark`); everything else, including the other 3 currently free (`gruvbox`, `material`, `rosePine`), moves to `PRO_THEME_KEYS`.
- Existing users on a newly gated theme: no grandfathering and no migration notice (edge case). Their saved value stays in storage; `availableTheme()` shows the fallback (`amoled`) until they pick a free theme or upgrade, and non-Pro users can only select free ones (already enforced in `Themes.tsx`).
- Today: 11 of 17 selectable themes are already Pro; 6 are free (`amoled`, `oneDark`, `githubDark`, `gruvbox`, `material`, `rosePine`); `solarized` is retired (`PRO_THEME_KEYS` in `src/constants/themes.ts`), free fallback is `amoled`.
- Change: reduce free selection to a small set (`amoled`, `oneDark`, `githubDark`, final) and move the rest to `PRO_THEME_KEYS`. Add new exclusive Pro themes as `public/themes/<name>.css` plus `THEME` entries (theme-only colours; contrast-check each).
- Because `availableTheme` falls back to `amoled`, existing users on a newly gated theme keep their saved choice but see the fallback. Add a one-time notice in `Themes.tsx` / `ThemeSwatchPicker.tsx` ("Your theme X is now part of Pro"). Decide whether to grandfather currently selected themes (see Open questions).
- Update theme preview copy and `ComponentsShowcase`.

### 7. Result-card styling
- Free: basic landscape card with the `ninjatype.com` mark (`ResultCard.tsx`, lines ~78 and ~94).
- Pro: themed card palettes (`lib/shareThemes.ts`, `shareThemePalettes.server.ts`), avatars (`CardAvatar`, `lib/shareAvatar.ts`), story/portrait formats, and watermark removal.
- Attribution: the only brand mark on the card is the plain `ninjatype.com` text (header right in landscape/portrait, footer in the story format). **Decided: option A.** The mark stays on every card for free and Pro (shared cards are a free acquisition channel); Pro only adds styling. Options B (hide for Pro) and C (bigger free badge) were rejected; revisit B only if data shows Pro users share less.
- Share links (`/share`, `functions/share.ts`, `shareImageRequest.ts`): a Pro flag must not be trusted from the URL for server-rendered images. Either sign the style params or verify the sharer's entitlement server-side; otherwise free users can request Pro styles by editing the URL. Treat that as acceptable only for cosmetic params and document it.

## Phase 2: conversion polish
- Locked-state prompts use `proNudge` (max one per session, dismissible).
- History banner when older sessions are hidden.
- Result screen: one line on the locked finger/bigram section.
- Funnel: sign up, trial, checkout. Measure per-feature lock click-through to decide what to expand.

## Migration and risk

| Risk | Mitigation |
| --- | --- |
| Existing users lose features they use | Do not delete data; gate display and new creation only; grandfather existing materials; announce in `/pro/` and a one-time in-app notice |
| Paying users see locks while the account loads | `loading` and `error` treated as unlocked; seed from cached pro flag |
| Client-only gating is bypassable | Acceptable for cosmetic and own-data features; sync stays server-enforced |
| Churn from gating themes that were free | Keep a decent free set; grandfather decision below |
| SEO or Lighthouse regression | Gated panels render after mount, below the fold with `client:visible`; run `check:seo` and Lighthouse |
| Strict modes break localized input | Test romaji/Arabic/German layouts before enabling |
| Terms/Privacy mismatch | Update `terms-of-service.md` and `/pro/` FAQ with the release |

## Order of work

0. Free-account gating (`plan/feature/free-account-gating.md`) is done first.
1. Phase 0 (extend entitlements with Pro, `ProLock`, copy hooks, analytics events).
2. Items 3 (export) and 4 (material limit): small, self-contained.
3. Items 1 and 2 (stats and history): largest user-visible lock.
4. Item 5 (strict modes): new feature, most testing.
5. Items 6 and 7 (themes, result card).
6. Phase 2 and trial.

Release each item behind a flag in `entitlements.ts` (`enabled: false`) so they can ship and be switched on together or one at a time.

## Validation (per AGENTS.md)

`bun run build`, `bun run check`, `bun test src`, `bun run check:seo`; screenshot locked and unlocked states at 1280px and 390px from the production preview. Unit tests for `entitlements`, `historyExport`, history windowing, material limit and grandfathering, config revert for non-Pro, and `ProLock` rendering. Update `README.md`, mark this plan, bump minor version (`bun run version:minor`).

## Decisions

1. Themes: no grandfathering; users without Pro can only switch to a free theme.
2. History window: guests none, free the last 4 weeks; older data keeps syncing (upload) to the account and unlocks on Pro.
3. Material: 3 free items.
4. Themes free: 3.
5. Trial: follow-up, not this release.

## Open questions


2. Free backup upload: default on or opt-in? Per-user row cap value?
