# Learn: free lessons, Pro coaching layer

Status: Proposed 2026-11-28 (revised twice: all lessons free; Words mode added; Fix-my-keys moved to `/training/`). Not started. Open decisions in section 7.

## 1. Principle

- **Every lesson is free.** No level, course or key is locked behind Pro, now or later. No account is needed to learn.
- **Pro sells personalisation and continuity on top of the lessons**, not the lessons themselves: your progress follows you, the lessons adapt to you, and you can see how you are improving.
- The free experience must stay complete on its own. A free user never hits a dead end; Pro prompts appear only next to the Pro tool they describe.

## 2. Current state

- Free `/learn/`: 4 finger pairs x 3 levels (`src/constants/fingerLessons.ts`), letters plus `, . ; /`. Unlock needs 10 stars and 95% accuracy.
- Progress in `learn-progress` (`src/store/learn.ts`) is **local only and not part of history sync**. It stores best WPM, best accuracy, stars and merged key stats per level; it keeps **no attempt history**.
- Key feedback (latency and accuracy per key, `src/lib/learnKeyFeedback.ts`) is shown but not acted on.
- Drill text is random key strings (`generateSentenceFromKeys`); there is no way to practise with real words.
- Pro today: history sync, adaptive training (`/training/`, built from typing-test history, letters only, `src/lib/training/weakKeys.ts`), custom themes. Entitlement via `$account` (`src/store/account.ts`).

## 3. Offering inside `/learn/`

### 3.1 Free for everyone: Words mode

A practice option on the level screen: **Letters** (today's random key strings) or **Words** (real words that use the level's keys). Free and Pro users both get it; signed-out users too.

- **Setting:** a `key-group` toggle on `FingerPractice` (`ToggleButtonGroup`, single choice). Stored in `learn-progress`-adjacent config key `learn-drill-mode`, default `letters` so existing behaviour is byte-identical.
- **Word rule (implemented, `src/lib/learn/wordDrill.ts`, pure, seeded):** the drill is real words that contain the level's keys. Candidates are lowercase pool words of 2 to 7 letters with at least one level key; each is scored by the share of its letters that are level keys, and words made mostly of practised keys are preferred. A greedy cover then picks words until every level key appears, and extra words fill the drill to 10 (a level with many keys may need up to 14 words). Punctuation keys ride on words (`word;`, `a/b`). With fewer than 8 candidate words, or a key no word contains, the drill falls back to letter groups and the UI says so.
- **Word source:** the locale word list (`/api/words/<dict>/`, `words-<locale>-1k` for locales) so German and other locale paths work; English uses the 1k and 5k lists. Profanity filtered with the list used by the typing test.
- **Scoring:** same gate (10 stars, 95% accuracy). Stars, bests and key feedback count equally in both modes, so the mode never changes how fast you unlock. Each attempt records its `mode`. Decision 2 below.
- **Typing input unchanged:** paste and drop stay blocked.

### 3.2 Pro features inside `/learn/`

| # | Pro feature | What the learner gets | Free equivalent |
| --- | --- | --- | --- |
| 1 | **Lesson sync** (first release) | Levels, stars, bests and key stats follow the account across devices | Progress on this device |
| 2 | **Progress over time** (first release) | Attempt history per level: speed and accuracy trend, per-key latency trend, before and after for each key | Best speed, best accuracy, stars |
| 3 | **Custom lesson** | Pick your own keys or words and get a levelled drill with the same stars and key feedback | Fixed lessons |
| 4 | **Review schedule** | Completed levels come back for a short retention check at growing intervals (1, 3, 7, 21 days); a "due today" list on `/learn/` | Retake any level manually |

### 3.3 Moved to `/training/`: Fix-my-keys

The follow-up drill weighted to the keys you missed or hesitated on **lives in `/training/`, not `/learn/`**. `/training/` is already the Pro home for adaptive practice, and learn data becomes one more input.

- `/learn/` result panel and hub link to it: "Practise your weak keys in Training" (Pro), with the weak keys of that level pre-selected through a query parameter. Free users see a single dismissible `ProBadge` row linking to `/pro/`.
- `/training/` gains a "From your lessons" section: weak keys per finger level, from learn key stats, shown with the evidence (error rate, latency, sample count) and a generated drill. The drill generator is the existing `src/lib/training/drills.ts` plus a learn-stat input; no second engine in `/learn/`.
- Learn data also feeds the daily routine and the weekly review (lessons completed, keys improved, keys still weak).
- Minimum-sample thresholds apply (`MIN_SAMPLES` in `src/lib/training/weakKeys.ts`); below them the section shows "not enough lesson practice yet".

Not gated, ever: lessons, levels, stars, TypeNinja, Words mode, key feedback map, locale layouts, any course in section 4.

Lapse: synced data stays in the account and on the device; Pro tools stop generating new drills, charts and schedules. Nothing is deleted and no lesson locks.

## 4. Free content expansion (separate track, all free)

More free lessons make `/learn/` rank better and give the Pro tools more to work on. Same level shape as the finger lessons.

| Course | Levels | Content |
| --- | --- | --- |
| Number row | 4 | 4 5 6 7, then 3 8, 2 9, 1 0; last level mixes digits into dates and prices |
| Shift and capitals | 3 | opposite-hand Shift, capitalised words, sentence starts |
| Punctuation | 3 | `' " - ? !`, then `: ( )`, then mixed prose |
| Symbols | 4 | shifted number row, brackets, operators |
| Real words by reach | 6 | real words limited to home row, +top, +bottom, left hand, right hand, alternating |
| Letter pairs and rhythm | 4 | common bigrams, trigrams, word endings, same-finger pairs |

Later, by demand: programmer pack, numpad and data entry. Each course opens with a short written technique note. Out of scope: certificates, exam-recognition claims, video.

This track can ship before, after or alongside the Pro layer; the Pro features in section 3 work on the existing twelve levels.

## 5. Architecture

- **Words mode:** `src/lib/learn/wordDrill.ts` plus a word-pool loader shared with the typing test; `FingerPractice` picks the generator by mode. `generateSentenceFromKeys` stays as the Letters generator. Locale levels use `fingerLevelFor()` keys, so QWERTZ and others work.
- **Attempt log:** new `src/store/learnAttempts.ts` (`learn-attempts`, capped per level) recording `{ id, lessonId, level, mode, wpm, accuracy, keyStats, at }`. Recorded locally for everyone so an upgrade has history; charts are the Pro part. `learn-progress` shape is not changed.
- **Sync:** add learn progress and attempts to the existing history sync (`src/lib/historySync.ts`). Merge by best-of per level (stars, bests), attempts append-only by ID. Explicit import of local progress on first sign-in, as history does.
- **Progress charts:** `src/components/learn/LearnProgress.tsx` on `/learn/` (below the cards), using the existing echarts wrapper `src/lib/echarts.ts`, loaded `client:visible`.
- **Custom lesson:** reuse `KeySelector` in an editable mode and the `/my-material/` cleaning rules for pasted words; Words mode applies to it too.
- **Schedule:** `src/lib/learn/review.ts`, pure: due dates from completion date and last check result.
- **Training integration:** `src/lib/training/` gains a learn-stats reader; no changes to the existing typing-test analysis.
- **UI:** small Pro panels inside `FingerPractice` (result state) and `FingerSelection`. Free users see one compact, dismissible `ProBadge` row per panel linking to `/pro/`, never a modal, never during typing. Labels as props for later localisation.
- **Gate:** read `$account` after mount. Client-side gating is enough: the value is in synced data and generated drills.
- **Courses (section 4):** `src/constants/learnCourses.ts`, `src/store/learnCourses.ts`, a shared practice shell generalised from `FingerPractice`, routes `/learn/courses/[course]/`.

## 6. Pages and SEO

- `/pro/`: add a "Lesson coaching" card (links to `/learn/`), a line in `PRO_INCLUDES`, and keep "lessons" in `FREE_FOREVER`. Update the `ProFeatures` test (asserts three cards). FAQ entry "Are the lessons free?" on `/learn/` and `/pro/` with matching schema.
- `/learn/` title, description and H1 unchanged. New course pages are indexable with unique metadata; validate slugs with keyword research first (no volumes verified).
- Update `llms.txt`, README, and the Free/Pro wording in `src/content/blog/ninjatype-pro.md`.

## 7. Decisions

Settled by the owner on 2026-11-28:
- First Pro features are **sync and progress over time**.
- **Words mode** is free and Pro.
- **Custom lesson** is Pro.
- **Fix-my-keys** moves to `/training/`.

Still open:
1. **Words mode and unlocks.** Recommended: words and letters count equally toward stars and unlocks. Alternative: Words mode counts only for practice, not unlocks.
2. **Default mode.** Recommended: Letters stays the default for existing users; Words default for new learners after level 1? (Recommended: keep Letters everywhere until we see usage.)
3. **Attempt log for free users.** Recommended: record locally for everyone, charts for Pro only.
4. **Free courses (section 4).** Now, later, or never. Recommended: after the first Pro features, starting with Number row and Shift.
5. **Review schedule** intervals (1, 3, 7, 21 days) and whether a failed check changes anything (recommended: no).
6. **Weak-key handoff:** open `/training/` with the level's keys pre-selected via query parameter (recommended), or only a link.

## 8. Phases

**Status: phases 1 to 6 implemented** (see `src/components/learn/README.md` for the architecture). Phase F (free courses) stays a separate, unstarted track.

| Phase | Work | Size |
| --- | --- | --- |
| 1 Words mode | `wordDrill.ts`, mode toggle, tests, README and FAQ (free; ships on its own, no account needed) | 3 days |
| 2 Attempt log and sync | attempts store, learn data in history sync, import step, tests | 4 to 5 days |
| 3 Progress over time | per-level and per-key trend charts, gate, `/pro/` card, 390px layout | 3 days |
| 4 Training handoff | "From your lessons" in `/training/`, weak-key links from `/learn/`, learn input to routine and weekly review | 3 to 4 days |
| 5 Custom lesson | editable key picker, pasted words, levelled drill | 3 days |
| 6 Review schedule | due list, retention checks | 3 days |
| F Free courses | data model, shared practice shell, six courses, course pages | 2 weeks, independent |

Sizes are rough, for one developer. Each phase: `bun run build`, `bun run check`, `bun test src`, `bun run check:seo`, screenshots at 1280px and 390px, README update, `bun run version:minor`. New shared components go on `/components/`.

## 9. Tests

- Word drill: contains every level key, only level or earlier keys in strict mode, falls back with a message when the pool is under 8 words, stable for a seed, works for locale lists.
- Mode: default is Letters; toggling does not change saved progress; stars count the same in both modes.
- Schedule: due dates, pass and fail paths.
- Sync merge: best-of per level, attempts deduped by ID, two devices never lose stars.
- Training handoff: below minimum samples shows the empty state; weak keys come from learn stats only.
- Free path: `src/store/learn.test.ts` passes untouched; a signed-out user can complete every level in both modes.
