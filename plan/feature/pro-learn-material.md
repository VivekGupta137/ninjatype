# Learn: free lessons, Pro coaching layer

Status: Proposed 2026-11-28 (revised: all lesson content is free). Not started. Needs sign-off on the decisions in section 7.

## 1. Principle

- **Every lesson is free.** No level, course or key is locked behind Pro, now or later. No account is needed to learn.
- **Pro sells personalisation and continuity on top of the lessons**, not the lessons themselves: your progress follows you, the lessons adapt to you, and you can see how you are improving.
- The free experience must stay complete on its own. A free user never hits a dead end; Pro prompts appear only next to the Pro tool they describe.

## 2. Current state

- Free `/learn/`: 4 finger pairs x 3 levels (`src/constants/fingerLessons.ts`), letters plus `, . ; /`. Unlock needs 10 stars and 95% accuracy.
- Progress in `learn-progress` (`src/store/learn.ts`) is **local only and not part of history sync**. It stores best WPM, best accuracy, stars and merged key stats per level; it keeps **no attempt history**.
- Key feedback (latency and accuracy per key, `src/lib/learnKeyFeedback.ts`) is shown but not acted on.
- Drill text is random key strings (`generateSentenceFromKeys`).
- Pro today: history sync, adaptive training (`/training/`, built from typing-test history, letters only, `src/lib/training/weakKeys.ts`), custom themes. Entitlement via `$account` (`src/store/account.ts`).

## 3. Pro offering inside `/learn/`

| # | Pro feature | What the learner gets | Free equivalent |
| --- | --- | --- | --- |
| 1 | **Lesson sync** | Levels, stars, bests and key stats follow the account across devices | Progress on this device |
| 2 | **Fix-my-keys drill** | After any drill, a generated follow-up that over-weights the keys you missed or hesitated on in that level, with the evidence shown | Key latency and accuracy map (view only) |
| 3 | **Progress over time** | Attempt history per level: speed and accuracy trend, per-key latency trend, "before and after" for each key | Best speed, best accuracy, stars |
| 4 | **Review schedule** | Completed levels come back for a short retention check at growing intervals (1, 3, 7, 21 days); a "due today" list on `/learn/` | Retake any level manually |
| 5 | **Custom lesson** | Pick any keys (or paste a set of words) and get a levelled drill with the same stars and key feedback | Fixed lessons |
| 6 | **Learn in the weekly review** | Lessons completed, keys improved and keys still weak appear in the `/training/` weekly review and daily routine | none |

Features 2, 4 and 6 extend the existing adaptive training rather than creating a second engine: learn key stats become another input to `src/lib/training/`.

Not gated, ever: lessons, levels, stars, TypeNinja, key feedback map, locale layouts, any new course in section 4.

Lapse: synced data stays in the account and on the device; Pro tools stop generating new drills and schedules. Nothing is deleted and no lesson locks.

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

- **Attempt log:** new `src/store/learnAttempts.ts` (`learn-attempts`, capped per level) recording `{ id, lessonId, level, wpm, accuracy, keyStats, at }`. Recorded for everyone locally so a later upgrade has history; charts are the Pro part. `learn-progress` shape is not changed.
- **Sync:** add learn progress and attempts to the existing history sync. Merge by best-of per level (stars, bests), attempts append-only by ID. Explicit import of local progress on first sign-in, as history does.
- **Drill engine:** `src/lib/learn/remedial.ts`, pure and seeded: takes a level's keys plus key metrics, returns a drill that still contains every level key but weights weak ones. Minimum-sample thresholds like `MIN_SAMPLES` in `src/lib/training/weakKeys.ts`, with an "insufficient evidence" state.
- **Schedule:** `src/lib/learn/review.ts`, pure: due dates from completion date and last check result.
- **Custom lesson:** reuse `KeySelector` in an editable mode and the `/my-material/` cleaning rules for pasted words.
- **UI:** small Pro panels inside `FingerPractice` (result state) and `FingerSelection` (due today, trends link). Free users see one compact, dismissible `ProBadge` row per panel linking to `/pro/`, never a modal and never during typing. Labels as props for later localisation.
- **Gate:** read `$account` after mount. Client-side gating is enough here because the value is in synced data and generated drills, not in static content.
- **Courses (section 4):** `src/constants/learnCourses.ts`, `src/store/learnCourses.ts`, a shared practice shell generalised from `FingerPractice`, routes `/learn/courses/[course]/`. Number-row and Shift highlight in `LessonKeyboard`. Locale layouts need their own key tables.

## 6. Pages and SEO

- `/pro/`: add a "Lesson coaching" card (links to `/learn/`), a line in `PRO_INCLUDES`, and keep "lessons" in `FREE_FOREVER`. Update the `ProFeatures` test (asserts three cards). FAQ entry "Are the lessons free?" on `/learn/` and `/pro/` with matching schema.
- `/learn/` title, description and H1 unchanged. New course pages are indexable with unique metadata; validate slugs with keyword research first (no volumes verified).
- Update `llms.txt`, README, and the Free/Pro wording in `src/content/blog/ninjatype-pro.md`.

## 7. Decisions needed

1. **Which Pro features ship first.** Recommended: 1 (sync), 2 (fix-my-keys), 3 (progress over time). They need no new content and are the clearest value.
2. **Attempt log for free users.** Recommended: record locally for everyone, show charts only to Pro. Alternative: record only for Pro (simpler, but no history on upgrade).
3. **Free content expansion.** Build the six free courses now, later, or not at all. Recommended: after the first Pro features, starting with Number row and Shift.
4. **Custom lesson** as Pro (recommended) or free. It is close to the free `/my-material/`.
5. **Review schedule intervals** (1, 3, 7, 21 days) and whether a failed check re-locks nothing (recommended) or lowers stars.
6. **Where Pro prompts show** for free users: result panel and `/learn/` hub only (recommended).

## 8. Phases

| Phase | Work | Size |
| --- | --- | --- |
| 1 Attempt log and sync | attempts store, learn data in history sync, import step, tests | 4 to 5 days |
| 2 Fix-my-keys | remedial generator, result-panel UI, evidence, gate, `/pro/` card | 3 to 4 days |
| 3 Progress over time | per-level and per-key trend charts, 390px layout | 3 days |
| 4 Review schedule and weekly review | due list, retention checks, learn data in `/training/` | 4 days |
| 5 Custom lesson | editable key picker, pasted words, levelled drill | 3 days |
| F Free courses | data model, shared practice shell, six courses, course pages | 2 weeks, independent |

Sizes are rough, for one developer. Each phase: `bun run build`, `bun run check`, `bun test src`, `bun run check:seo`, screenshots at 1280px and 390px, README update, `bun run version:minor`. New shared components go on `/components/`.

## 9. Tests

- Remedial generator: contains every level key, weights weak keys, stable for a seed, insufficient-evidence state.
- Schedule: due dates, pass and fail paths.
- Sync merge: best-of per level, attempts deduped by ID, two devices never lose stars.
- Free path: `src/store/learn.test.ts` passes untouched; a signed-out user can complete every level.
