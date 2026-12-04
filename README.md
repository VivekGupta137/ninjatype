# NinjaType — Free Typing Test & Touch Typing Practice

[NinjaType](https://www.ninjatype.com/) is a free, open-source typing practice website for testing your typing speed, learning touch typing, and working on keyboard accuracy. Practise English words or quotes, follow progressive finger lessons, and race with friends in your browser.

**[Take a free typing test →](https://www.ninjatype.com/)**

[![NinjaType: free online typing tests, touch typing lessons, and typing games](https://www.ninjatype.com/images/og-image.png)](https://www.ninjatype.com/)

![Version](https://img.shields.io/badge/version-5.1.0-blue.svg)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![GitHub Sponsors](https://img.shields.io/github/sponsors/VivekGupta137?label=Sponsor&logo=github&color=EA4AAA)](https://github.com/sponsors/VivekGupta137)

## Find your typing practice

| Your goal | Where to start |
| :--- | :--- |
| Measure typing speed and accuracy | [Free online typing test](https://www.ninjatype.com/) — practise words or quotes and see your WPM and accuracy. |
| Learn consistent finger placement | [Touch typing lessons](https://www.ninjatype.com/learn/) — start with home keys and unlock harder reaches. |
| Play a typing game with friends | [Multiplayer typing race](https://www.ninjatype.com/multiplayer-typing-race/) — create or join a room and compare results. |
| Challenge your personal best | [Ghost Race typing practice](https://www.ninjatype.com/ghost-race/) — practise against a benchmark from your saved typing history. |
| Practise your own text | **My material** (`/my-material/`) — paste notes, clauses or any passage and type it section by section or as a whole. |
| Review completed typing sessions | [Typing speed history and analytics](https://www.ninjatype.com/history/) — compare your saved speed, accuracy, and progress. |
| Try a playful code display | [Hacker Typer simulator](https://www.ninjatype.com/hacker-typer/) — turn keypresses into a simulated hacker screen. |

The navigation has two rows: the logo and practice streak on the left with History and Settings on the right, then labeled links for Practice, Learn, Typing race, Ghost race, Blog, and Hacker Typer. On narrow screens, swipe the tool row horizontally; keyboard focus also reveals off-screen links.

## Free online typing test

Use NinjaType to take a baseline typing speed test and repeat it with the same settings as you practise. The typing area gives immediate feedback on correct letters and mistakes, while the statistics show words per minute (WPM) and accuracy.

- **Words, timed tests, and quotes:** choose a word-count exercise, a timer, or a quote passage.
- **English word lists:** practise with 1,000-, 2,000-, or 5,000-word dictionaries, including focused word-length sets.
- **Quote collections:** choose programming, motivational, funny, and other passages.
- **Book passages:** the Passages mode serves 30 opening passages (40–150 words) from public-domain classic novels (`src/data/passages-en.json`, Project Gutenberg texts with straight quotes and dashes for typing). The book, writer and year show under the text and on the result; the shuffle key in the toolbar picks another passage. Sets are per locale (`src/constants/passages.ts`); locales without a set hide the mode. English only for now.
- **Test settings:** the practice toolbar is one line — mode keys, the settings key, then quick presets. The settings dialog holds every option (mode, length presets, quote set, and Pro custom lengths and challenge rules).
- **Performance feedback:** inspect typing speed, accuracy, per-key errors, and key latency.
- **Focused advanced stats:** results and history show rhythm, burst versus sustained pace, and finger load. Error-type and key-pair panels are omitted; existing local measurements remain compatible.
- **My material:** paste your own text at `/my-material/` (up to 50,000 characters, 20 items). It is stored only in this browser (`localStorage` key `custom-material:items`), cleaned to plain ASCII on save (curly quotes, accents and symbols converted, unsupported characters removed, with a preview), split into ~25-word sections. "Start practice" opens the typing view directly (or "Resume section N" after progress); a toolbar switches between Section and Whole text (current section to the end) and steps the section by 1 or 5. Completed runs appear in History as "My material"; the text itself is never saved there. The page is `noindex`.
- **Saved progress:** keep settings and completed practice history in your browser.
- **Theme choices:** use AMOLED, Dracula, Nord, Tokyo Night, Catppuccin, and other themes.

Typing practice and finger lessons need no account. Shared multiplayer rooms use a security check before entry.

## Continue practising and build a daily habit

- **A quiet next step after each test:** one inline recommendation points to finger lessons, controlled practice, or Ghost Race. An info icon reveals the evidence and comparable results without adding a dashboard card.
- **Your previous pace:** a quiet “last attempt” readout shows your previous solo-test WPM, including older saved sessions. Accuracy, settings, and up to five comparable earlier results are available behind the info icon. There is no resume button or separate daily challenge.
- **Automatic daily practice streak:** an outline flame and a count such as `14 day` sit beside the logo in the top navigation row. Complete a scored typing test, finger lesson, Ghost Race, or multiplayer race to count as practice—no separate challenge, opt-in, dictionary, or one-minute requirement. Yesterday’s streak stays active while today is still available; missing a full day resets the count, but not your saved results. Multiple sessions count once per local calendar day. The tooltip explains your status and the rules. Until today’s practice is complete, the flame gently flickers with a soft danger-red fill. It returns to the normal static icon immediately after completion; reduced-motion preferences disable the flicker.

- **Brief celebrations:** first daily practice shows confetti and “+1 added to your daily streak”. A strictly higher all-time recorded WPM across tests and races shows a congratulatory personal-best popup with the old and new speeds. Both achievements combine into one notice. The first-ever score establishes a baseline; ties do not trigger a record celebration. Ghost Race and multiplayer use the same completion flow, while lesson scores remain separate.

Celebrations never block typing or move keyboard focus. Confetti ends after about three seconds; the popup dismisses after eight seconds (paused while hovered or focused), or with its close button, Escape, navigation, or further typing. Reduced-motion users receive the popup without moving confetti. Saved history and repeated multiplayer results do not replay celebrations. The all-time record is retained separately from the bounded session list so history trimming cannot produce a false new record.

The [Pro gating plan](plan/feature/pro-gating.md) stages advanced stats, history exports, saved-material limits and organisation, strict tests, built-in themes and result-card styling behind disabled-by-default flags in `src/lib/entitlements.ts`. Changing tiers does not erase saved material or previously backed-up Pro history. Apply `bun run db:account 0014` before deploying the new sync code; sync remains per-device opt-in.

Practice credit uses the local completion date. Opening a page or starting an unfinished attempt does not count; completed sessions need positive speed and some correct output. History and practice dates stay in this browser and are removed by clearing typing history. A compact date ledger preserves your streak when detailed sessions are trimmed. Existing practice history is backfilled, and previously earned challenge dates remain credited. Lesson credit updates the ledger without mixing lesson scores into test history. Comparisons require saved settings metadata; older records can still supply the previous-attempt speed.

## Touch typing lessons for beginners

The learning path has **four finger pairs with three focused levels each**. Each pair starts with its home keys before adding upper and lower reaches:

| Finger pair | Starting keys | Progression |
| :--- | :--- | :--- |
| Index | `F` and `J` | Home anchors → inward and upper reaches → lower reaches |
| Middle | `D` and `K` | Home anchors → `E` and `I` → `C` and comma |
| Ring | `S` and `L` | Home anchors → `W` and `O` → `X` and period |
| Pinky | `A` and `;` | Home anchors → `Q` and `P` → `Z` and slash |

Earn **10 stars with at least 95% accuracy in one completed session** to unlock the next level. A new level starts at zero stars and keeps earlier keys in the drill. Retake any unlocked level to review difficult movements without losing your progress.

The keyboard guide includes **key latency and accuracy views**. Theme-based key colors highlight movements that need practice; hover over a key to see measured values and sample counts. Completed-drill feedback is saved separately for each level.

**Words mode** (free) swaps the random key strings for real words that contain the level's keys; stars and unlocks count the same. **NinjaType Pro** adds a coaching layer to the English lessons: progress over time, a review schedule that brings mastered levels back after 1, 3, 7 and 21 days, custom lessons (`/learn/custom/`) built from chosen keys or pasted words, a "From your lessons" key drill on `/training/`, and access to the full retained lesson attempt history. Finger lessons stay free; later levels need a free verified account. Verified accounts can opt into history and lesson sync per device (`/api/learn-sync`).

Master all twelve levels to unlock TypeNinja. [Start the touch typing lessons](https://www.ninjatype.com/learn/) and work at a pace that keeps your movements consistent.

## Typing guides and practice routines

The [NinjaType typing blog](https://www.ninjatype.com/blog/) explains finger placement, speed measurement, accuracy, and practice routines. Start with:

- [Touch typing for beginners](https://www.ninjatype.com/blog/touch-typing-for-beginners/) — learn the home position and build a repeatable practice routine.
- [Home row typing and finger placement](https://www.ninjatype.com/blog/home-row-typing-finger-placement/) — understand which fingers cover which QWERTY keys.
- [How to improve typing accuracy](https://www.ninjatype.com/blog/improve-typing-accuracy/) — identify recurring mistakes and practise difficult keys.

## Arabic typing practice (`/ar/`)

The Arabic tree (right-to-left) offers a typing test at `/ar/typing-test/` with a harakat-free Modern Standard Arabic word list, touch-typing lessons on the Arabic 101 keyboard at `/ar/learn-typing/`, a solo race at `/ar/typing-race/`, a friends race at `/ar/multiplayer-typing-race/`, and Arabic guides at `/ar/blog/`.

## Teacher classrooms

Teachers create a classroom at [`/teacher/`](https://www.ninjatype.com/teacher/) (marketing page) and manage it in `/teacher/dashboard/`. Students join with a code at `/classroom/`, choose what to share and can leave at any time; challenge results always reach the teacher. Teacher Free covers up to 3 students; Premium ($5.99/mo or $50/yr) adds unlimited students (fair use 500), CSV export and groups; schools contact us. Students under 13 may not sign up. The app screens are `noindex` and excluded from the sitemap; only `/teacher/` is indexed.

- Plan and status: `plan/feature/teacher.md`. Shared contract: `src/lib/teacher/types.ts`; server code: `src/server/account/teacher*.ts`; migrations in `db/account-migrations/`.
- Billing needs the Dodo products `DODO_PRODUCT_TEACHER_MONTHLY` and `DODO_PRODUCT_TEACHER_YEARLY` in `wrangler.jsonc` (placeholders `REPLACE_WITH_DODO_PRODUCT_ID` until created per environment).

## Advertiser orders

At `/advertise/`, new and existing accounts must explicitly enable advertiser features in Step 1. The account gets advertiser access and the Advertiser badge immediately, even before its first order. Existing order holders who have not opted in must accept once; their orders are retained. Sponsorship and sponsored-review orders then collect brand details, use hosted payment, and open a private editable preview. A paid preview is not published until the advertiser submits it and an operator reviews it. Advertiser access does not change Pro entitlement.

**Deployment:** apply the advertiser migrations `db/account-migrations/0005_advertiser.sql`, `db/account-migrations/0006_advertiser_access.sql`, `db/account-migrations/0007_advertiser_subscriptions.sql`, and `db/account-migrations/0008_repeat_blog_reviews.sql` in order before deploying. Apply migration 0008 atomically and deploy the matching account worker before serving purchase requests. Advertiser checkout defaults to disabled. Configure Dodo API and webhook secrets per environment, with `products:read`, `checkout_sessions:write`, `subscriptions:read`, and `payments:read` for advertiser checkout and return confirmation. Use fixed USD recurring products with no trial, calendar billing every month, 3 months, or year, and Dodo's recommended 20-year subscription period for `DODO_PRODUCT_AD_MONTH`, `DODO_PRODUCT_AD_QUARTER`, and `DODO_PRODUCT_AD_YEAR`; `DODO_PRODUCT_REVIEW` is a one-time USD product. Use the same four product IDs for regular and promotional pricing. Set promotional discounts on the Dodo products themselves, not as checkout discount codes. NinjaType checks Dodo’s preview to verify that the exact pre-tax price shown on site matches both the first charge and all recurring charges before opening checkout. Variable pricing is not supported. When the promotion ends, remove the product discounts for new checkouts and verify existing subscriptions retain their agreed rate.

For local checkout, use `DODO_PAYMENTS_ENVIRONMENT=test_mode` and set `ADVERTISER_CHECKOUT_ENABLED=true` in `.dev.vars`, then restart `bun run dev:account`. Set the same flag in the deployment’s test environment to verify checkout, return confirmation, and signed Dodo `payment.succeeded` and `subscription.*` events before enabling live checkout. Advertiser subscriptions do not grant Pro. Billing starts at checkout, separate from manual publication. An operator must check the paid-through date and update published placements after renewals or expiration. For cancellation requests, stop renewal in Dodo before the next billing date; refund handling remains manual. No card details are stored by NinjaType.

**Manual review:** inspect submitted rows in `ad_order` using restricted database access. To request changes, set `status='changes_requested'` and `review_note` for the matching `order_id`; the advertiser can edit and resubmit. A single advertiser can purchase multiple blog reviews; each order retains its own payment and review history, and the next purchase resumes any unpaid draft first. To approve, manually publish the sponsor or labelled blog review first, then set `status='active'`. Rejections and refunds require manual handling. There is no admin dashboard or automatic publication. Checkout locks a pending order to its original payment session; if creating the session fails or expires, investigate the provider state and contact the customer before manually resolving the lock—never blindly unlock a potentially payable session.

## Run NinjaType locally

Install [Bun](https://bun.sh/) and Node.js 24 for Astro tooling. With [nvm](https://github.com/nvm-sh/nvm), use the repository's `.nvmrc` to select Node 24:

```bash
git clone https://github.com/VivekGupta137/ninjatype.git
cd ninjatype
nvm install
nvm use
bun install
bun run dev
```

Open **http://127.0.0.1:4347/**. The port is configured in `astro.config.mjs`.

| Command | Purpose |
| :--- | :--- |
| `bun run dev` | Start the local Astro development server. |
| `bun run check` | Check Astro and TypeScript diagnostics. |
| `bun run build` | Build the production site into `dist/`. |
| `bun run preview` | Preview the production build locally. |
| `bun run check:seo` | Check generated SEO metadata and routes. |
| `bun test src/components/common/Navbar.test.tsx` | Verify labeled tool/utility rows and active navigation states. |
| `bun test src/lib/celebrations.test.ts src/store/celebrations.test.ts src/components/PracticeCelebration.test.tsx src/store/online.test.ts` | Verify achievement triggers, duplicate prevention, retained records, SSR and Ghost Race completion. |
| `bun test src/lib/customMaterial.test.ts` | Verify text cleaning, sectioning and stored-material validation. |
| `bun test src/lib/practiceJourney.test.ts src/store/history.test.ts src/store/learn.test.ts` | Verify recommendations, previous-attempt speed, practice streaks, lesson credit and persistence. |
| `bun test src/store/learn.test.ts src/lib/learnKeyFeedback.test.ts` | Verify lesson progression and per-key feedback. |
| `bun test src/lib/bigramStats.test.ts src/store/bigramAnalytics.test.ts src/components/analytics/AdvancedStats.test.tsx` | Verify native pair capture, history aggregation, and focused analytics panels. |
| `bun run dev:multiplayer` | Start the local multiplayer Worker. |
| `bun run test:multiplayer` | Run multiplayer checks. |
| `bun run version:sync` | Sync the README version badge with `package.json`. |

See the [multiplayer backend documentation](workers/multiplayer/README.md) for room setup, local configuration, and backend deployment.

### Stack and project layout

NinjaType uses [Astro](https://astro.build/), [React](https://react.dev/), TypeScript, [Nanostores](https://github.com/nanostores/nanostores), and [Apache ECharts](https://echarts.apache.org/). The site deploys to Cloudflare Pages; shared multiplayer rooms use a separate Cloudflare Worker with Durable Objects.

```text
src/pages/             Website routes and API endpoints
src/components/        Typing, lessons, analytics, and shared UI
src/store/             Typing state and saved browser progress
src/content/blog/      Typing guides and articles
src/styles/            Theme-aware application styles
public/themes/         Theme variables
public/images/         Site images
workers/multiplayer/   Shared typing-race backend
```

### Cloudflare Pages deployment

Cloudflare Pages installs dependencies before the build. Use the public npm registry configured in `.npmrc` and the committed Bun lockfile.

| Setting | Value |
| :--- | :--- |
| Build command | `bun run build` |
| Build output directory | `dist` |
| `BUN_VERSION` | `1.2.14` |

**Account email (verification and password reset):** new accounts must confirm their address before they can sign in, and users can reset a forgotten password by email. Emails go through the Resend API (`src/server/account/email.ts`). Set the `RESEND_API_KEY` secret (`wrangler pages secret put RESEND_API_KEY`) on every deployed environment; without it the account API returns 503 outside localhost. Optionally set `EMAIL_FROM` (default `NinjaType <account@ninjatype.com>`, on a Resend-verified domain). Sign-up, `/request-password-reset` and `/send-verification-email` each require a Cloudflare Turnstile token (actions `signup`, `reset`, `verify`) when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set; the two email routes are also limited to 5 requests per IP per 15 minutes. Before the first deploy with Resend, apply `db/account-migrations/0013_grandfather_email_verified.sql` (`bun run db:account 0013`) so accounts created before its cutoff are not locked out. Local dev without `RESEND_API_KEY` keeps the old behaviour (instant sign-in, no reset).

If automatic dependency installation is disabled with `SKIP_DEPENDENCY_INSTALL=true`, use `bun install --frozen-lockfile && bun run build`. Deploy the multiplayer Worker separately using its documentation.

## Contributing and support

Bug reports, accessibility improvements, typing exercises, and documentation contributions are welcome. Use [GitHub Issues](https://github.com/VivekGupta137/ninjatype/issues) for reproducible problems or feature proposals, and submit a pull request with relevant verification.

If you use NinjaType, you can support its development by starring this repository, [sponsoring on GitHub](https://github.com/sponsors/VivekGupta137), or [supporting on Patreon](https://patreon.com/VGupta).

## License

NinjaType is released under the [GNU General Public License v3.0](LICENSE). Created by [Vivek Gupta](https://github.com/VivekGupta137).
