# Free account gating

Status: Proposed. Not started. **Ships before** `plan/feature/pro-gating.md`.

## The rule

A **free account with a verified email** is required for the things below. No payment. Everything else stays open.

| Needs an account | Stays open to guests |
| --- | --- |
| Racing rooms: create, join, invite link, spectate, public room list, rematch | **Quick race** |
| `/my-material/`: saving, library and practising your own texts | The page itself: intro, how it works, examples, FAQ (visible and indexable) |
| Learn: lessons above level 1 | `/learn/` pages (all content), **level 1 of every finger** |

Verified email: accounts created before 2026-12-04 are already marked verified (migration `0013`). Unverified users see "Verify your email" with a resend button. **When email verification is switched off** (no `sendEmail` configured, e.g. local and preview builds; `src/server/account/auth.ts:54`), a signed-in user counts as verified, otherwise nobody could ever pass the gate.

**History tiers:** **guests** (not signed in) see **no past attempts**: `/history/` shows a sign-up prompt. **Free accounts** see attempts from the **last 4 weeks (28 days)**, with no cap by count. **Pro** sees the complete history. It applies to **practice history** (`/history/`, typing test sessions, results analytics) and **learn attempts** (key metrics in `KeySelector`, attempt lists). Anything hidden is shown as **locked**: a count plus "Unlock with Pro" (free) or the sign-up prompt (guests). Stored data is never deleted, locally or on the server, and bests and streaks still count hidden attempts. Teacher-shared history is never limited. While the account is loading or fails to load, nothing is hidden (no flash of the locked state).

**Pro dependency:** the locked-history teaser links to `/pro/`. If Pro checkout is not live when this ships, `/pro/` shows the feature list with "Coming soon, get notified" instead of checkout; the teaser wording stays the same.

## Shared building blocks (built first)

| New file | What it does |
| --- | --- |
| `src/lib/entitlements.ts` | One place that says what needs an account or Pro. Pro plan extends it. |
| `src/components/account/RequireAccount.tsx` | Shows the sign-in or verify prompt. Props: `reason`, `preview` (what to show behind it and while loading), `alternative`. Never flashes the prompt while the account is loading. |
| `src/server/account/session.ts` | Server helper: current user and `emailVerified` (true when verification is off, see above). |
| `src/lib/accountApi.ts` + `/api/me` (edit) | `AccountUser` gains `emailVerified: boolean` (today it is only `{ id, name, email }`); `/api/me` in `src/server/account/handler.ts` returns it; `$account` (`src/store/account.ts`) stores it. Nothing reads verification on the client today. |
| `src/lib/accountGateFlags.ts` | Per-surface switches read from `/api/multiplayer/config` and `/api/auth-config`: `MULTIPLAYER_REQUIRE_ACCOUNT`, `MATERIAL_REQUIRE_ACCOUNT`, `LEARN_REQUIRE_ACCOUNT` (all default `true`). Any surface can be turned off without a code change. |
| `src/lib/learn/historyWindow.ts` | `visibleWindow(items, { tier, now, at })`: shared tier rule (`guest` = none, `free` = 28 days, `pro` = all) for practice history and learn attempts; returns `{ visible, lockedCount }`. |
| `src/lib/accountNext.ts` (edit) | Keeps `?room=&epoch=`, lesson links (`/learn/fingers/<finger>/?level=`) and `/my-material/?start=&from=` through sign-in **and through email verification**: the verification email's `callbackURL` carries `next`, so a friend from an invite link lands back in the room after clicking the email link. |
| Analytics events | `account_gate_shown`, `account_gate_signup`, `account_gate_verified`, `account_gate_return`, each with `surface` (`multiplayer`, `material`, `learn`, `history`). Sent via the existing GTM `dataLayer`. |

## Changes per page

### `/multiplayer-typing-race/` (and 9 localized pages)
Localized: `ar/multiplayer-typing-race`, `da/skrivekonkurrence`, `de/tipp-rennen`, `fr/defi-dactylo`, `it/gara-di-dattilografia`, `ja/taisen-taipingu`, `nl/blind-typen-wedstrijd`, `no/skrivekonkurranse`, `sv/skrivtavling`.

- Page content, FAQ and schema: unchanged. Update FAQ text and schema together if they say "no account needed".
- `MultiplayerContainer.tsx`: the room form, public room list and spectate button sit inside `RequireAccount`. **Quick race button stays outside.**
- Invite link `?room=`: guest sees the prompt, signs up or in, verifies, returns, and the room opens.
- `useMultiplayer.ts`: show `account_required` / `email_unverified` errors as the prompt.
- Server: `functions/api/multiplayer/[[path]].ts` returns 401/403 for `/rooms`, `/socket` and `/directory` without a verified session. `/config` stays public and adds `requiresAccount`.
- Worker: `workers/multiplayer/index.ts` verifies a signed `X-Ninja-User` header (secret `ACCOUNT_LINK_SECRET` on both sides). Remove unused zone routes in `workers/multiplayer/wrangler.jsonc`.
- Kill switch: `MULTIPLAYER_REQUIRE_ACCOUNT` (default `true`).
- **Rollout order:** (1) worker accepts the signed header but does not require it; (2) Pages function starts enforcing; (3) worker requires the header. Races running at deploy time finish; old tabs that call `/rooms` get `account_required` and show the prompt instead of a generic error.
- **Nickname:** defaults to the account name; users can still edit it per race (stored as today). The account id, not the nickname, is sent to the worker.
- **Abuse:** rate limit room creation and joins per account id in the worker (e.g. 20 rooms/hour); an admin can block an account id (`blocked` flag checked in the Pages function).
- Strings: `src/i18n/` for each locale.

### `/my-material/`
Today the page is `noindex` and fully client-rendered (`client:only="react"` in `src/pages/my-material.astro`), so crawlers see nothing. Change it to a normal landing page whose initial HTML is visible to everyone; only the tool is gated.

- `src/pages/my-material.astro`: add server-rendered content above the tool: one `<h1>` ("Type your own text: custom typing practice"; must contain "typing" for `check-seo.mjs`), short intro, how it works (paste, choose sections, practise), example use cases (medical notes, legal clauses, code, language study), privacy note ("stays in this browser"), and an FAQ (`FaqSection`, `client:visible`) with matching `FAQPage` JSON-LD through `createSchemaGraph(...)`.
- SEO metadata: keep the existing title ("Type Your Own Text: Custom Typing Practice | NinjaType", 54 characters) and description (153 characters, measured in `dist/my-material/index.html`), both within AGENTS.md limits, canonical `https://www.ninjatype.com/my-material/`. **Remove `noindex`** so the page can rank, and add it to the sitemap (check the `astro.config.mjs` filter does not exclude it). Checked against the current build (`dist/my-material/index.html`): `<meta name="robots" content="noindex, follow">`, **zero `<h1>`**, one JSON-LD block (site-level only, no `FAQPage`/`WebPage` for the page), and no SSR content. Required edits: (1) drop `noindex` in `src/pages/my-material.astro`; (2) remove `my-material` from the sitemap exclusion regex in `astro.config.mjs` (line 49); (3) add `/my-material/` to the routes checked in `scripts/check-seo.mjs` (needs `Organization`, `WebSite`, `WebPage`, `WebApplication`, `FAQPage` like other app pages, one H1, unique title/description); (4) link to it from discoverable places (footer, Learn guides, Navbar already links it). Then rebuild and run `bun run check:seo`. Current `check:seo` on the existing `dist/` passes for the 6 listed routes, but that build predates this plan.
- Tool area: `MyMaterial.tsx` (`client:only`) inside `RequireAccount`. Guests see a static preview of the editor (disabled textarea with sample text) behind the sign-in prompt, so the page never looks empty. Verified accounts get the working tool.
- Existing items in the browser are kept and reappear after sign-in. Copy says "saved in this browser".
- Training links (`TrainingPanel.tsx`, `LessonKeys.tsx`, `PriorityKeys.tsx` open `/my-material/?start=<id>&from=training`): `?start=` and `&from=` survive the sign-in return through `accountNext`. Canonical stays `/my-material/` without query.
- **Classroom is not affected:** `ChallengeRunner.tsx` (`/classroom/challenge/`) uses `startCustomRun` from `src/store/customPractice.ts` and only imports `my-material.css`, not the `MyMaterial` component. Put the gate in `MyMaterial.tsx` / the page, never in `customPractice.ts` or `customMaterial.ts`.
- Kill switch: `MATERIAL_REQUIRE_ACCOUNT`.
- Client-only gate (no server data to protect).

### `/learn/` and localized hubs
`ar/learn-typing`, `da/maskinskrivning`, `de/tippen-lernen`, `fr/apprendre-a-taper-au-clavier`, `it/dattilografia`, `ja/typing-practice`, `nl/blind-typen`, `no/touch-typing`, `sv/tangentbordstraning`.

- Content, stars and cards: unchanged.
- `FingerCard` (shows "Level N / 3"): when a guest's current level is 2 or 3, the card shows a lock icon and "Free account needed" next to the level line. The level list on finger pages does the same for levels 2 and 3 (separate from the existing star lock wording).
- One static line: "Level 1 is free for everyone. Create a free account to unlock the remaining levels and sync your progress."

### `/learn/fingers/<finger>/` (and 9 localized finger pages)
Localized: `[finger]` pages under `ar/learn-typing`, `da/maskinskrivning`, `de/tippen-lernen`, `fr/apprendre-a-taper-au-clavier`, `it/dattilografia`, `ja/typing-practice`, `nl/blind-typen`, `no/touch-typing`, `sv/tangentbordstraning`.

- `.astro` content, FAQ and schema: unchanged.
- `FingerPractice.tsx`: level 1 works for guests. Levels 2+ show the lesson preview with the typing area replaced by the prompt: "Create a free account to unlock this level and sync your progress." Guard `startLearnPractice` (`src/store/learnKeyboard.ts`) and input focus.
- **SEO rule:** server HTML and the loading state must equal today's lesson markup. Verified by comparing built HTML before and after.
- `src/lib/learn/access.ts` (new): `FREE_LESSON_LEVELS = 1`, `lessonRequiresAccount(level)`.
- Existing local progress stays visible; guests can't add above level 1.
- **Level-up moment:** there are 3 levels per finger (`FINGER_LEVEL_COUNT`); level 2 unlocks after 10 stars on level 1. For guests, the level-up celebration (`PracticeCelebration`) changes from "Level 2 unlocked" to "Level 1 done. Create a free account to continue to level 2 and keep your progress." with the sign-up action. This is the main conversion point.
- **Guests already on level 2 or 3** (saved `currentLevel`): the page opens on their level with the prompt over the typing area and a "Practise level 1" button so they can still type without an account.
- Kill switch: `LEARN_REQUIRE_ACCOUNT`.

### History tiers (`/history/`, results analytics, learn attempts)
- Uses `visibleWindow` from `src/lib/learn/historyWindow.ts`: guests none, free accounts 28 days, Pro all.
- Practice history: `src/store/history.ts` readers (`/history/` list, chart and stats via `useHistory`, key analytics in `KeyAnalyticsSection.tsx`) show the tier's list plus a locked row "N attempts older than 4 weeks are hidden. Unlock with Pro" (guests get the sign-up prompt instead).
- Learn attempts: `KeySelector.tsx` metrics and any attempt list use the window. `LearnPro.tsx` coaching is already Pro-only (non-Pro users see a teaser), so it is unchanged.
- Stars and best scores per finger are progress, not history: never windowed.
- Not windowed by design: `HistoryFilters.tsx` (controls only), `src/store/analytics.ts` (live test metrics, no history), `StreakInsights.tsx` and the personal best in `ResultOverview.tsx` (bests and streaks count hidden attempts), and `TrainingPanel.tsx` weekly review (covers the last 7 days, inside the window).

### Account sync (server)
- `src/server/account/learnSync.ts` (and `/api/learn-sync` in `handler.ts`): verified free accounts can upload everything; download returns the last 4 weeks for free accounts, all for Pro. Cap rows per user.
- Same rule for `/api/sync` (practice history), see `pro-gating.md`.
- `/account/`: small line "Backed up. Older attempts unlock with Pro."
- Storage cap per free user (server): 1000 practice sessions and 300 learn attempts (same as the local caps); oldest rows beyond the cap are dropped. Pro keeps the existing limits.

### Other text updates
- Privacy policy: what is stored for free accounts (email, practice sessions, learn attempts and progress), how long (until account deletion), that locked history is kept, not deleted, and how to delete the account. Consent: EU/EEA, UK, CH, CA and AU visitors need consent-gated analytics before the gate events fire (AGENTS.md §3.6); check against the CMP before launch.
- `/help/`, FAQs, `llms` output, `terms-of-service.md`, `plan/pro-monetization.md` "Free stays free" list, `README.md`.
- `/components/` showcase: add `RequireAccount`.

## SEO concerns and fixes

Checked against the current `dist/` build and `scripts/check-seo.mjs`.

| # | Concern (evidence) | Fix |
| --- | --- | --- |
| 1 | **Visible text becomes false.** FAQ answers say multiplayer "does not require an account" (`src/constants/faq.ts` lines 82 and 87, answer text also in the `FAQPage` JSON-LD); `src/lib/llms.ts` line 33 says "No account is required"; the localized strings `"Runs in your browser · no sign-up needed"` exist in every `src/i18n/app-*.ts`; the multiplayer page description and `/lp/` copy may repeat it. Search engines compare schema with visible text, and false claims hurt trust. | Change visible text and JSON-LD together from the same source in `src/constants/faq.ts` ("Quick race needs no account; rooms need a free verified account"). Grep `no account`, `without registration`, `sign-up needed`, `ohne Anmeldung` etc. in all locales, `/lp/*`, blog posts and `llms*.txt`. Keep the Ghost Race FAQ (line 133) as is: Ghost Race is not gated. Re-check that `check:seo` FAQ-in-initial-HTML assertions still pass. |
| 2 | **Hydration swaps content.** `FingerPractice`, `MultiplayerContainer` and `FingerSelection` are SSR'd (`client:load`); the finger page HTML contains the lesson ("level 1 / 3", "Level 2 · locked", stars, key list). A gate that renders a skeleton or prompt while the account loads would remove that content from the crawled HTML and cause layout shift. | `RequireAccount` takes a `preview` prop; `loading` and server render output today's markup. Only `out` and `unverified` (client, after mount) overlay the typing area. Acceptance test: built-HTML text diff for `/learn/fingers/pointer/`, `/multiplayer-typing-race/` and one localized finger page is empty (apart from the new static line). Check CLS stays at 0 (the prompt reuses the typing area's space). |
| 3 | **Cloaking risk.** Showing crawlers the full lesson while guests get a prompt is allowed for gated content only if the page honestly shows what is available (Google "paywalled content" guidance applies to subscription/registration walls) and does not serve different content by user agent. | No user-agent logic. Same server HTML for everyone; the gate is purely client-side after mount. Level 1 is genuinely available. Optionally mark gated parts with `isAccessibleForFree: false` structured data only if adding `CreativeWork` schema; not required. Do not add it to `WebApplication`. |
| 4 | **`/my-material/` is `noindex`, has no `<h1>`, and is excluded from the sitemap** (`astro.config.mjs` line 49). | See that section. Additionally: `check-seo.mjs` asserts for every route the H1 matches `/typing/i`, plus `Organization`, `WebSite`, `WebPage`, `WebApplication` and `FAQPage`, canonical equal to `origin + route`, sitemap inclusion, 100-170 character description, unique title and description. Make the H1 contain "typing" ("Type your own text: custom typing practice"). Add the route to `routes` only when it satisfies all of those. Also drop `my-material` from the line-49 regex and from any `Disallow`/noindex list. |
| 5 | **Thin indexable page.** A landing page that is mostly a locked tool risks "thin content". | At least ~300 words of real content (how it works, 3-4 use cases, privacy, FAQ with 5+ questions), a disabled-editor preview with sample text, one primary keyword intent (custom typing practice with your own text), no duplicate of other pages' text. |
| 6 | **hreflang reciprocity.** English pages emit `en-*` + `x-default` automatically (19 alternate links in the current HTML). `/my-material/` is English-only; localized navbars hide it (`locale === "en"` in `Navbar.tsx` line 50). | Keep `/my-material/` English-only: no locale alternates. Do not add it to localized sitemaps. No change needed to existing localized pages. |
| 7 | **Redirect/robots interplay.** If the Pages function returns 401 for `/api/multiplayer/*`, crawlers must still render pages. `robots.txt` must keep `Allow: /api/words/` (word lists are needed for rendering). `/api/multiplayer/config` stays public. | Verify the gate only touches `/rooms`, `/socket`, `/directory`; run the existing `robots` assertions in `check:seo`. Do not add `Disallow` for gated routes. |
| 8 | **Sign-in redirect leaks into index.** The prompt links to `/account/?next=...`; `/account/` is `noindex`. `next` URLs contain `?room=&epoch=`. | Prompt links get `rel="nofollow"`; canonical and sitemap never include query URLs. Invite URLs already carry the canonical of the race page (check `og:url` equals canonical, not the invite URL). |
| 9 | **Performance budget (Lighthouse >= 90).** `RequireAccount` adds a nanostore subscription and an overlay to already-hydrated islands. | No new bundles on content pages: import `RequireAccount` inside existing islands only. Lazy-load the sign-in form. Run `lighthouserc` on `/learn/fingers/pointer/` and `/multiplayer-typing-race/`. |
| 10 | **Localized pages.** Same fix must apply to 9 locales; a missed locale shows English prompt text on a localized page (language mismatch). | Strings in each `src/i18n/app-*.ts` via `tr()`; test lists all 10 locales; the finger-page diff check runs for at least `de`, `fr`, `ja`, `ar` (RTL check for `ar`: prompt uses logical CSS properties). |

### SEO acceptance checklist (before merge)

- [ ] Built-HTML text diff of the three SSR pages above is empty (plus the one new static line on `/learn/`).
- [ ] No page claims "no account" for a gated feature (grep across `src/`, `public/llms*.txt` output, `/lp/*`).
- [ ] FAQ text equals FAQ JSON-LD for all changed FAQs; `check:seo` passes.
- [ ] `/my-material/` indexable, in sitemap, one H1 containing "typing", full schema set, added to `check-seo.mjs` routes.
- [ ] `node scripts/check-alternative-pages.mjs` still passes (comparison pages untouched or consistent).
- [ ] hreflang unchanged on all existing pages.
- [ ] Lighthouse >= 90 on the two main pages; CLS 0.
- [ ] Search Console: record baseline impressions and clicks for `/learn/fingers/*` and `/multiplayer-typing-race/` and compare 4 weeks after launch.

## Order of work

1. Building blocks (incl. `emailVerified` in `/api/me`, flags, events, `visibleWindow`).
2. Multiplayer (server first, then the page).
3. My materials (landing content and SEO first, then the gate).
4. Learn gate, then history tiers (practice and learn), then sync.
5. Text updates.

## Risks and how they're handled

| Risk | Handling |
| --- | --- |
| Fewer races and invites | Quick race stays open; invite link returns the friend to the room after sign-up |
| SEO loss on `/learn/` or race pages | Same server-rendered content; only the interactive part is gated; run `check:seo` and compare built HTML |
| Worker reachable without the check | Signed header; remove unused zone routes |
| Email delivery blocks verification | Resend button; verify the email path before launch |
| Account outage blocks racing | Error state with retry and Quick race; kill switch |
| Email never configured in an environment | Verification counts as passed when it is off |
| Old tabs or in-progress races at deploy | Staged worker rollout; prompt instead of error |
| Guests see nothing, so sign-up never reduces what a user sees | Sign-up only adds: 4 weeks for free accounts, all for Pro; hidden data is kept |
| Guests lose local data | Nothing is deleted |

## Success criteria and rollback

Measured 4 weeks after each surface launches (baseline taken the week before):

| Metric | Target | Rollback trigger |
| --- | --- | --- |
| Gate to verified sign-up (`account_gate_verified / account_gate_shown`) | ≥ 10% | < 3% after 2 weeks |
| Room races per week | ≥ 70% of baseline | < 50% of baseline |
| Learn level-2 starts per week | ≥ 60% of baseline | < 40% of baseline |
| Search Console clicks on `/learn/fingers/*`, `/multiplayer-typing-race/` | Within ±10% | Drop > 20% |

Rollback = switch that surface's flag off; no deploy needed.

## Tests and checks

- Unit: `lessonRequiresAccount`, `visibleWindow` (guest none, free 28 days and no count cap, Pro all; `lockedCount`), `emailVerified` when verification is off, gate flags off, `accountNext` invite round trip, `RequireAccount` states, handler 401/403, worker header (missing, expired, forged), learn-sync window.
- Existing `quickRace.test.ts` unchanged and passing.
- Manual at 1280px and 390px: guest, unverified, verified, error; invite link through sign-up and the email link back to the room; guest level-up on level 1; guest saved on level 3; classroom challenge unaffected.
- `bun run build`, `bun run check`, `bun test src`, `bun run test:multiplayer`, `bun run check:seo`.
- Update `README.md`, mark this plan, bump minor version.

## Open questions

None blocking. Assumed (confirm): the history tiers cover practice history and learn attempts; success targets are starting points. Decided: guests see no past attempts, free accounts see the last 4 weeks, Pro sees everything (the rest is shown locked); level 1 of each finger is the only guest lesson, and other levels ask for a free account "to sync progress and unlock".

## Implementation status

**Done:** `RequireAccount` + `AccountPrompt` (`src/components/account/RequireAccount.tsx`), `emailVerified` on `/api/me`, per-surface kill switches (`MULTIPLAYER_REQUIRE_ACCOUNT`, `MATERIAL_REQUIRE_ACCOUNT`, `LEARN_REQUIRE_ACCOUNT`; `/api/auth-config` `gates`, `/api/multiplayer/config` `requiresAccount`), Pages-function enforcement for rooms/socket/directory with signed `X-Ninja-User` (`ACCOUNT_LINK_SECRET`; worker enforces when `ACCOUNT_LINK_REQUIRED=true`), worker zone routes removed, racing-room card gate, `/my-material/` indexable landing + gated tool + FAQ schema + sitemap/SEO check, learn level 2+ gate (FingerPractice/FingerCard/hub text), history tiers (`useHistory`, `src/lib/learn/historyWindow.ts`): guests see no past attempts (sign-up prompt), free accounts the last 4 weeks, Pro everything; key analytics on `/history/` windowed (`src/lib/keypressWindow.ts`: exact 28-day cut for recent attempts, monthly buckets kept when the month overlaps the window; hidden for guests); learn key metrics in `KeySelector` rebuilt from timestamped drills in the window (`src/lib/learn/keyWindow.ts`; undated legacy totals count as older), shared `historyTierFor`; server sync for verified free accounts (`/api/sync` and `/api/learn-sync` upload everything, download the last 28 days for free, all for Pro; 403 `verify_required` when unverified; practice-history row cap 1000 free / 10000 Pro, oldest pruned), client sync open to verified accounts with a full re-pull when the tier changes, "Backed up…" line on `/account/`, gate analytics events, localized strings (`app-*.ts`), FAQ/llms text, tests.

**Not done:** per-account room-creation rate limit and admin block in the worker; privacy/terms/help copy review; `/components/` showcase entry; remaining "no account" claims in lp/blog/about; version bump.

**Rollout:** set `ACCOUNT_LINK_SECRET` on the worker first, then on Pages (the worker rejects headers it cannot verify), verify, then set `ACCOUNT_LINK_REQUIRED=true` on the worker.
