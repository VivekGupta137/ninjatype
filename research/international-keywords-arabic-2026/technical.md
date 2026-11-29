# Arabic (`ar`, RTL) — technical research for NinjaType

**Scope:** research only, no `src/` changes. Companion to `research/international-keywords-arabic-2026/` (suggest/trends/verify harvests) and `plan/international-expansion.md`. All line numbers verified against the working tree on 2026-11-29.

---

## 0. Headline findings (read first)

1. **The typing engine's per-character rendering breaks Arabic joining (shaping).** `src/components/keyboard/Word.tsx` splits every word with `text.split('')` and renders **one `<div class="letter">` per codepoint** (via `src/components/keyboard/Letter.tsx`). Each isolated inline-block element forms its own text run, so every Arabic letter renders in its **isolated form** — a word like سلام renders as ‹س ل ا م› instead of ‹سلام›. This is the make-or-break item (§2.2). Everything else in the engine (ghost overlay, line scrolling, caret, stats) is width/codepoint-based and direction-agnostic.
2. **`astro.config.mjs` does not list `ar`.** AGENTS.md prose says `ar` is a configured locale, but `i18n.locales` (~line 36) and the sitemap i18n map (~line 50) contain only `en, de, fr, it, nl, no, da, sv, ja`. Both must be extended. This is a **doc/config mismatch** worth fixing in AGENTS.md when `ar` lands.
3. **No `dir` support exists.** `src/layouts/BaseLayout.astro:44` renders `<html lang={lang}>` with no `dir` attribute anywhere. RTL requires threading a new prop `LocaleLayout → BaseLayout`.
4. **CSP + PWA need no changes for a self-hosted Arabic font** — `public/_headers` already allows `font-src 'self'`, `/fonts/*` is immutable-cached, and VitePWA's `globPatterns` already includes `woff2`. Only `src/styles/fonts.css`, `public/fonts/`, and a preload in `src/components/common/CommonHead.astro:13` (pattern exists) are touched (§5).
5. **Multiplayer server side is shaping-agnostic.** `workers/multiplayer/dictionaries.ts` builds race text as a plain space-joined string server-side; shaping is purely a client-rendering concern. Only dictionary registration changes (`src/lib/multiplayer/protocol.ts` + worker `lists`). **Client-side** multiplayer reuses `Paragraph`/`Word`, so it inherits the §2.2 shaping fix.
6. **WPM stays `/5` across all locales** (10+ call sites, listed in §2.6). Recommendation: keep the formula untouched for comparability; localize only the labels. The Arabic word list is harakat-stripped, so char counts are stable.
7. **Search demand explicitly expects tashkeel-free text:** the query harvest (`suggest/ar-AE.json`) contains **«بدون حركات»** ("without diacritics"). The SKILL.md word-list recipe already strips harakat (`[\u064B-\u0652\u0640]`); lessons should too.
8. **CSS is largely RTL-clean already** (logical properties in `ui.css`, `LocaleLayout` styles). The physical-property hits are enumerated per file in §6; the only structural RTL problem is the multiplayer race track, which bakes in LTR progress direction (`multiplayer.css:572–576`).

---

## 1. Locale wiring: every file to touch for `ar`

Ordered roughly as a writer would hit them. `EN` behavior must stay byte-identical throughout (snapshot `dist/` before starting — SKILL.md gotcha).

### 1.1 Config & infrastructure

| # | File | Change |
|---|------|--------|
| 1 | `astro.config.mjs` ~:36 | Add `"ar"` to `i18n.locales` (currently `["en","de","fr","it","nl","no","da","sv","ja"]`). |
| 2 | `astro.config.mjs` ~:50–58 | Add `ar: "ar"` to `sitemap({ i18n: { locales: { … } } })`. |
| 3 | `src/layouts/BaseLayout.astro` :33 (Props), :44 (`<html lang={lang}>`) | New optional prop `dir?: "ltr" \| "rtl"` (default `"ltr"`); render `<html lang={lang} dir={dir}>`. |
| 4 | `src/layouts/LocaleLayout.astro` | Pass `dir` to `BaseLayout` — either hardcode `dir={locale === "ar" ? "rtl" : "ltr"}` or add a `RTL_LOCALES` set in `src/i18n/index.ts` and look it up. LocaleLayout already handles `lang={locale}`, `ogLocale={OG_LOCALES[locale]}`, alternates. |
| 5 | `src/i18n/index.ts` :10 | Extend `LocaleCode` union with `"ar"`. |
| 6 | `src/i18n/index.ts` :50 `OG_LOCALES` | Add `ar: "ar_AE"` (UAE is the researched priority market; decision point — `ar_SA` is the alternative). |
| 7 | `src/i18n/ar.ts` (new) | Copy `src/i18n/ja.ts` shape: `brand, tagline, appLanguageNote, nav{test,learn,blog,startTest}, footer{heading,explore,legal,privacy,terms,about,links[4],appLinks[4],finePrint}, blog{indexTitle,indexDescription,indexHeading,indexIntro,practiceNote,practiceTestCta,practiceLearnCta,readMore,allPosts,publishedOn,updatedOn,backToBlog,relatedTitle}`. Register in `LOCALE_STRINGS` (:47), `BLOG_CONFIG` (:77, `collection: "blogAr"`, `dateLocale: "ar"`). |
| 8 | `src/i18n/app-ar.ts` (new) | Chrome-translation table keyed by **exact English strings** as they appear in `tr(locale, en, …)` call sites ("Never invent keys" — rule from `app-ja.ts` header). Wired via `LocaleConfig.strings` in `src/lib/learnLocale.ts`. |

### 1.2 Router / navigation / tests

| # | File | Change |
|---|------|--------|
| 9 | `src/lib/localeSwitch.ts` :10 | Add `"ar"` to `SwitchLocale`. |
| 10 | `src/lib/localeSwitch.ts` :17–27 | `LANGUAGE_OPTIONS`: add `{ locale: "ar", label: "العربية", home: "/<ar-home-slug>/" }`. |
| 11 | `src/lib/localeSwitch.ts` :31–37 | All 5 `ROUTE_ROWS` (typing-test, learn, blog, ghost-race, multiplayer) get an `ar` column with keyword slugs (from the keyword research; slug style = latinized per §3.2 of AGENTS.md, e.g. `/ar/typing-test/`). |
| 12 | `src/lib/localeSwitch.ts` :87 | Blog-post regex becomes `/^(?:\/(?:de|fr|it|nl|no|da|sv|ja|ar))?\/blog\/.+\/$/` (plus `localeHrefFor` finger-page mapping — mechanical once ROUTE_ROWS exist). |
| 13 | `src/lib/localeSwitch.test.ts` | Extend existing tests: `ar` resolves every counterpart route, blog post mapping, finger-page mapping. |
| 14 | `src/components/common/LanguageSwitch.tsx` :11–98 | New `Flag` branch for `ar` (inline SVG per the existing pattern; flags are the documented exception to theme-only colors). **Decision point:** Saudi Arabia flag (standard but politically loaded) vs. a neutral Arabic-calligraphy glyph («ع»). Flags carry no `aria-label` (frames are `aria-hidden`), so the label in `LANGUAGE_OPTIONS` does the naming. |
| 15 | `src/components/Header.astro` | Passes `locale` through; Arabic tagline comes from `LOCALE_STRINGS.ar.tagline`. Verify the `locale === "en"`-gated extras (ClassroomNavLink, Pro badge, `LiveUserCounter` fixed `bottom:23px; left:10px` inline physical style) are English-only so no RTL work needed there. |

### 1.3 App registry (`learnLocale`)

| # | File | Change |
|---|------|--------|
| 16 | `src/lib/learnLocale.ts` :62–63 | Add `"ar"` to `LearnLocale` union + `LEARN_LOCALES`. |
| 17 | `src/lib/learnLocale.ts` `LOCALE_CONFIG` | New entry (model on `ja` ~:126–132): `{ keys: FINGER_KEYS_AR, names: FINGER_NAMES_AR, headings: FINGER_HEADINGS_AR, levels: FINGER_LEVELS_AR, details: LESSON_DETAILS_AR, rows: ARABIC_101_LETTER_ROWS, routes: { practice: "/ar/typing-test/", learn: "/ar/typing-practice/", race: "/ar/<race-slug>/", ghost: "/ar/<ghost-slug>/" }, strings: appAr }`. |
| 18 | `src/lib/learnLocale.ts` (imports) | Import the new constants (§3.3). Helpers (`fingerKeysFor`, `keyboardRowsFor`, `dictionaryFor`, …) need **no further edits** — `dictionaryFor` is already generic (`` locale === "en" ? "1k" : `${locale}-1k` ``) and every helper falls back via `cfg(locale)?.X ?? EN_X`. |
| 19 | `grep` gate before finishing | `grep -rn '=== "de"\|/de/\|de-1k' src/` — repeat with `ar` equivalents to catch missed branches; three locale-type systems coexist (`LocaleCode`, `LearnLocale`, `SwitchLocale`). |

### 1.4 Content & pages

| # | File | Change |
|---|------|--------|
| 20 | `src/content.config.ts` (~:166 export) | `blogAr` collection copied from `blogDe`…`blogNo` pattern: `glob({ pattern: '*.(md|mdx)', base: './src/content/blog-ar/' })` + schema with Arabic `category` default. |
| 21 | `src/content/blog-ar/` (new dir) | Starter posts (plan §5 lists per-locale starter titles). |
| 22 | `src/pages/ar/…` (new tree) | Model on `src/pages/ja/`: `index.astro` (via `LocaleLayout`), `typing-test.astro` (practice screen — model on `src/pages/de/tippgeschwindigkeitstest.astro`: BaseLayout + `Header locale="ar"` + islands `LocalePracticeInit`/`ConfigToolbar`/`KeyboardContainer`/`PracticeJourney`/`BottomToolbar` all `client:load locale="ar"`, `AnalyticsContainer locale="ar"`, FAQ JSON-LD via `createSchemaGraph`), `typing-practice/` (hub + 4 finger lessons), race/ghost keyword pages, `lp/`, 404. |
| 23 | `plan/international-expansion.md` | §2 route table + *Implementation status* rows. |

**No changes needed:** `src/components/seo/SEO.astro` (alternates/`x-default`/`og:locale` are data-driven), `src/components/LocalePracticeInit.tsx` (works once the allowlist + `dictionaryFor` support `ar`), `public/_headers` (font CSP), `scripts/check-seo.mjs` (rules are generic — verify it passes).

---

## 2. RTL in the typing engine

### 2.1 How rendering works today

- `src/components/keyboard/Keyboard.tsx`: `#keyboard-wrapper` → hidden input `#kb-hidden-input` (value = typed text, native `onChange`) → `#keyboard-overlay` → `#keyboard` → `Paragraph`. Input is plain text — Arabic keyboard layouts produce real Arabic codepoints per keypress, **no IME needed** (unlike Japanese romaji→kana).
- `src/components/keyboard/Paragraph.tsx`: `paragraphText.split(" ")` → per-word `Word` components; line scrolling (the rAF effect) measures real `getBoundingClientRect().width` per word in DOM order and translates `#paragraph-content` by `lineNumber * -1 * var(--line-height)` (inline style). **Width-based ⇒ direction-agnostic; works for RTL** (wrapping depends on cumulative width only).
- `src/components/keyboard/Word.tsx`: `letters = text.split('')`, `typedLetters = typed.split('')`; per-char state machine (`Correct` / `Incorrect` / `Untyped` / `ExtraTyped` / `NotVisited`); extra typed letters render after the word with NBSP.
- `src/components/keyboard/Letter.tsx`: `<div class="letter" data-state=…>{showPipe && <div class="blink pipe"/>}<span>{char}</span></div>`.

### 2.2 The shaping problem (highest risk)

Arabic is a joined cursive script: each letter has 2–4 contextual forms chosen by the shaping engine **per contiguous text run**. Splitting a word into one element per codepoint fragments the run, so every letter renders isolated: **سلام → ‹س ل ا م›**. CSS `inline-block` on `.letter` (`global.css:343–348`) guarantees the fragmentation even before per-element isolation.

Options (spike must decide):

| Option | Mechanism | Pros | Cons |
|---|---|---|---|
| **A. Single text run per word** | Render the whole word as one `<span class="word-text">` (one text node) and mark per-char state via segmented spans **only around typed chars**, or overlay per-char state as a separate transparent layer | True joining, simplest visually | Per-char coloring breaks the run again if typed chars get their own elements; needs a layered approach: layer 1 = joined word, layer 2 = per-char state strip (e.g. `background`/`border-bottom` per char cell) |
| **B. Unicode presentation forms** | Map each char to its isolated/initial/medial/final presentation-form codepoint (U+FB50–FDFF / U+FE70–FEFF) per position | Keeps per-char elements | Fragile: wrong shaping at run boundaries, most modern fonts (incl. Noto Sans Arabic) **don't encode presentation forms** — forces a font like Amiri/Scheherazade; breaks search/copy semantics; strongly discouraged |
| **C. Accept isolated forms** | Ship as-is | Zero work | Unacceptable: looks broken, harms trust, kids/learners segment is the researched audience |

**Recommendation: A**, via a `dir`-aware render path in `Word.tsx`: when the word contains Arabic script (or always, on `/ar/`), render the word as a single text run plus a state-stripe layer, keeping per-char accuracy available via the existing stats pipeline (which is code-based, not DOM-based). Keep the caret as a separate absolutely-positioned element (see §2.3) instead of `showPipe` inside a per-char `Letter`.

**Spike (do first, ~half a day):** in a scratch branch, hardcode an Arabic word into `Word.tsx`, set `dir="rtl"` on `#keyboard`, and eyeball: (a) joining intact, (b) correct/incorrect coloring without breaking runs, (c) caret position at the *logical* end, (d) line-scroll math, (e) extra-typed-letter display (RTL mirror). This decides A vs. an alternative before any locale plumbing is written.

### 2.3 Caret / pipe

`.pipe` (`global.css:382–392`): `position:absolute; transform: translateX(-50%) translateY(30%); width:3px; height:var(--lg-font-size); z-index:-1` — **no `left`/`top`**, so it anchors at the *static position* inside the relative `.letter` box, i.e. the inline-start edge. Under `dir="rtl"` the static position flips to the right edge **automatically**. This is elegant but must be spike-verified (§2.2), because the caret should sit at the logical *end* of typed content, not the start of the next untyped char. `transform: translateX(-50%)` is direction-neutral (it centers on the anchor). Fallback: position the pipe with `inset-inline-start` logic in JS/CSS.

### 2.4 Ghost overlay, line scroll, blur, extra letters

- Ghost chars (`Paragraph.tsx` offset math, `data-ghost-typed` in `Letter.tsx`): codepoint-index-based; works in RTL. Visual check in spike (ghost overlay overlaps the right glyph).
- Line scroll: width-based (§2.1) — OK.
- Blur (`global.css:304`): fine. `#keyboard-overlay` (`:268–274`, `top:0; left:0`, full size): benign full-cover.
- Extra typed letters (`Word.tsx` + NBSP `\u00A0`): render in DOM order; in RTL they'll appear to the *left* of the word — correct behavior for RTL overflow typing. Spike-verify.
- Hidden input (`Keyboard.tsx`): currently sets `autoComplete="off" spellCheck="false"` but **not** `autoCorrect="off" autoCapitalize="off" inputMode` — add these for Arabic mobile keyboards (iOS aggressive autocorrect mangles Arabic input).

### 2.5 Letters that are not single codepoints

- **Lam-alef ligature لا** occupies one physical key (B position, §3.1) and inserts **two codepoints** (`U+0644 U+0627`) per keypress. The engine compares codepoints (`Word.tsx` `typedLetters[index] === char`), so words containing لا match correctly; `diffTypedText` in `src/lib/keypressStats.ts` diffs the common prefix and emits per-char events — both chars get recorded, key analytics still work. The only oddity: the pipe skips one letter per keypress (typed length jumps by 2). Cosmetic; note in the spike.
- **Hamza carriers** (أ إ آ ئ ؤ ء) are distinct codepoints — no special handling; the dictionary filtering (§4) must accept them (`^[\u0621-\u064A]+$` already does).
- **Tashkeel (harakat)** `U+064B–U+0652` and tatweel `U+0640`: **stripped from the word list** (SKILL.md recipe; supported by the «بدون حركات» search demand). The engine itself is codepoint-safe, but stripping keeps char-count metrics honest and matches what users type. If a user *types* harakat into a harakat-free target word, chars mismatch → marked incorrect. Acceptable for v1; document it. (Alternative: harakat-insensitive comparison — defer, adds engine complexity.)

### 2.6 WPM / CPM metrics for Arabic

The `/5` chars-per-word standard is embedded at (all verified):

- `src/store/analytics.ts:70–83` — `$rawCPM = count*60/time`, `$rawWPM = Math.ceil(rawCPM/5)`
- `src/store/learnAnalytics.ts:55–67`
- `src/store/online.ts:79,99`
- `src/lib/multiplayer/standings.ts:17`, `src/lib/multiplayer/engine.ts:240` (uses `[...text]` codepoint spread — correct for Arabic), `src/lib/multiplayer/localRun.ts:19`, `src/lib/multiplayer/trends.ts:33`
- `src/lib/sessionInsights.ts:13–16`, `src/lib/advancedStats.ts:43`

**Recommendation: do not change the formula.** (a) Cross-locale comparability (leaderboards, personal bests, multiplayer standings all share it); (b) Arabic average word length (~4.2 chars per Leipzig corpus data) makes `/5` a mild undercount of true words — same trade-off English makes. Localize only the **labels** (via `app-ar.ts` chrome strings): WPM → «كلمة/دقيقة» (ك/د), CPM → «حرف/دقيقة». Consider surfacing CPM more prominently on `/ar/` (Arabic typing tests conventionally show both; TypingStudy-ar does) — label change only, no metric work. Harakat stripping (§2.5) is what keeps these numbers stable.

---

## 3. Arabic 101 keyboard: layout, fingering, lessons

### 3.1 Letter mapping (standard Windows "Arabic (101)" / ASA layout) — verified standard

| Physical | Output | | Physical | Output |
|---|---|---|---|---|
| q | ض | | a | ش |
| w | ص | | s | س |
| e | ث | | d | ي |
| r | ق | | f | ب |
| t | ف | | g | ل |
| y | غ | | h | ا |
| u | ع | | j | ت |
| i | ه | | k | ن |
| o | خ | | l | م |
| p | ح | | ; | ك |
| [ | ج | | ' | ط |
| ] | د | | | |
| z | ئ | | , | و |
| x | ء | | . | ز |
| c | ؤ | | / | ظ |
| v | ر | | ` | ذ |
| b | **لا** (lam-alef, 2 codepoints from 1 keypress) | | n | ى |

Home row (physical `a s d f g h j k l ;`): **ش س ي ب ل ا ت ن م ك** — matches the task brief.

### 3.2 Key → finger mapping (physical QWERTY fingering, standard touch-typing)

| Finger | Home keys | Full reach (Arabic 101) |
|---|---|---|
| Left pinky | ش (`a`) | ش، ئ (`z`)، ذ (`` ` ``)، ج (`[`) |
| Left ring | س (`s`) | س، ء (`x`) |
| Left middle | ي (`d`) | ي، ؤ (`c`) |
| Left pointer | ب (`f`) + ل (`g`) | ب، ل، ر (`v`)، ف (`t`)، ق (`r`)، ض (`q`) |
| Right pointer | ا (`h`) + ت (`j`) | ا، ت، غ (`y`)، ه (`u`)، لا (`b`)، ى (`n`) |
| Right middle | ن (`k`) | ن، ع، ة (`m`) |
| Right ring | م (`l`) | م، خ، و (`,`) |
| Right pinky | ك (`;`) | ك، ط (`'`)، ح (`p`)، ظ (`/`)، ز (`.`) |

Home anchors (8): **ش س ي ب / ت ن م ك** (`homeKeys` per finger in `LESSON_DETAILS_AR`).

### 3.3 Shift layer (structure; exact table must be verified before implementation)

The Arabic 101 shift layer provides: the **harakat** (fatha َ, damma ُ, kasra ِ, tanwīn ً ٌ ٍ, sukūn ْ, shadda ّ) on Shift+letter positions of the top row; **Arabic punctuation** ، and ؟ in the shift layer; **lam-alef variants** (لأ لإ لآ) on shifted home-row keys; Arabic-Indic digits ١–٩٠ on the number row. ⚠️ **Do not implement the shift table from memory** — verify against `https://keyboardlayout.info` (Arabic 101) or the Windows on-screen keyboard during implementation (AGENTS.md honesty rule). Phase-C lessons and the dictionary exclude harakat anyway, so the shift layer only needs to be *documented* (keymap UI) and *reachable* (typing ، ؟), not mastered.

### 3.4 Constants files to create (pattern = German)

| File (new) | Content |
|---|---|
| `src/constants/arabic101Layout.ts` | `ARABIC_101_LETTER_ROWS: string[][]` (3 rows, plain chars, no number row — mirror `QWERTZ_LETTER_ROWS` in `src/constants/qwertzLayout.ts`) + `ARABIC_101_HOME_KEYS { left: ["ش","س","ي","ب"], right: ["ت","ن","م","ك"] }`. |
| `src/constants/fingerKeysAr.ts` | `FINGER_KEYS_AR: Record<FingerType, string[]>` (from §3.2), `FINGER_NAMES_AR` (السبابة/الوسطى/البنصر/الخنصر = pointer/middle/ring/pinky), `FINGER_HEADINGS_AR` (copy `fingerKeysDe.ts` structure). |
| `src/constants/fingerLessonsAr.ts` | `FINGER_LEVELS_AR` (3 levels × 4 fingers, mirrors `FINGER_LEVELS_DE`; see §3.5 for sentence generation) + `getFingerLevelAr`. |
| `src/constants/lessonDetailsAr.ts` | `LESSON_DETAILS_AR` (per-finger copy/description/homeKeys; pattern `src/constants/lessonDetailsDe.ts`). |

`LessonKeyboard.tsx` renders `keyboardRowsFor(locale)` via `keyDisplayLabel(key).toLowerCase()` — no-op for Arabic (no case). The visual keyboard depicts the **physical hardware**, so it must **stay LTR** on `/ar/` (rows left→right = physical layout); do not mirror it.

### 3.5 Lessons design — one deviation required

`src/constants/fingerLessons.ts` `generateSentenceFromKeys(keys)` builds 10 pseudo-words (3–6 chars) from a shuffled key pool. **For Arabic this is wrong**: random letter sequences render as broken isolated forms (§2.2) and teach broken visual patterns. **Recommendation:** for `ar`, generate drill words by **filtering real dictionary words to those containing only the level's keys** (top-frequency words from `words-ar-1k.json`), falling back to short CV/CVC syllables if a level's keys are too restrictive. Concretely: `generateDrillSentence` in `src/lib/learnLocale.ts` dispatches to a locale-specific generator via `LocaleConfig.sentenceOf` — implement `generateLevelSentenceAr` in `fingerLessonsAr.ts` following the `generateLevelSentenceDe = generateSentenceFromKeys(getFingerLevelDe(…).keys)` pattern but with the word-filter step. Level design stays 3-per-finger (home anchors → reach extension → full range) matching `LEVEL_STAR_TARGET = 10`, `LEVEL_ACCURACY_TARGET = 95`.

---

## 4. Word list: source, license, plumbing

### 4.1 Source

- **Primary: Monkeytype `arabic_10k`** (`monkeytype-github/frontend/static/languages/arabic_10k.json`) — MIT-licensed repo (matches how every other locale list was sourced; recipe codified in `.agents/skills/ninjatype-i18n/SKILL.md`):
  1. fetch the JSON (word+frequency pairs),
  2. strip harakat + tatweel: remove `[\u064B-\u0652\u0640]`,
  3. filter to `^[\u0621-\u064A]+$` (keeps hamza carriers, drops Latin/digits/punct),
  4. dedupe after stripping, sort by frequency, take **top 1000**,
  5. write `src/data/words-ar-1k.json` (same shape as `words-de-1k.json`).
- **Rejected:** `arabic_egypt_1k` (Egyptian dialect — SKILL.md already rejects it; MSA is the researched register).
- Cross-check against a public frequency list (e.g. OPEN-ARABIC-corpus / Leipzig Corpora Collection `ara-ara` — the German list cites Leipzig as description source; do the same for the `description` prop) and against the query harvest: users search «بدون حركات» → harakat-free list is a feature, say so in the dictionary description.

### 4.2 Plumbing (all mechanical, pattern = `ja-1k`)

| File | Change |
|---|---|
| `src/data/words-ar-1k.json` (new) | Top-1000 list. |
| `src/pages/api/words/[count].ts` | `import wordsAr1k from "@/data/words-ar-1k.json"` + getStaticPaths entry `{ params: { count: "ar-1k" }, props: { source: wordsAr1k, extraProps: { type: "wordlist", description: "أكثر ١٠٠٠ كلمة عربية شيوعاً — بدون حركات", length: <n> } } }`. Serves `/api/words/ar-1k/`. |
| `src/constants/wordTypes.ts` | `WORD_TYPES["ar-1k"] = "١٠٠٠ عربي"` (or "1K عربي" for chrome-consistency — decide during implementation); `LOCALE_DICTIONARY_KEYS.ar = ["ar-1k"]`. |
| `src/lib/raceWords.ts` | `RACE_WORDS.ar = wordsAr1k.words` (import + entry). |
| `src/lib/learnLocale.ts` | No change (`dictionaryFor` already returns `"ar-1k"`). |
| `src/components/LocalePracticeInit.tsx` | No change (switches `$config.dictionary` when the current one isn't in `dictionaryKeysFor("ar")`). |
| Word settings visibility | Keep the established Phase-B pattern: no visible dictionary selector on `/ar/` (`WordSettings` stays unmounted; `LocalePracticeInit` switches silently — plan §Implementation status). |

---

## 5. Local Arabic font

### 5.1 Candidates (all OFL; pick one)

| Font | Notes |
|---|---|
| **Noto Sans Arabic** (recommended) | Google OFL; humanist sans harmonizes with Nunito; variable-weight woff2 available; **no presentation-form codepoints** (U+FB50–FDFF/FE70–FEFF) — fine under option A (§2.2), disqualifying under option B. |
| **Cairo** | OFL; geometric, very common in Arabic UI; includes Latin. Heavier weight range. |
| **Tajawal** | OFL; designed for UI/text; lighter files. |
| **Amiri** | OFL; naskh serif; **does include presentation forms** — only relevant if §2.2 option B were chosen. |

### 5.2 Serving checklist (concrete)

1. Download subsetted woff2 (Arabic block; include Latin if the face carries it) → `public/fonts/noto-sans-arabic-<weight>.woff2` + `noto-sans-arabic-OFL.txt`; add a line to `public/fonts/README.md` (file exists).
2. Third `@font-face` in `src/styles/fonts.css` (existing file has exactly two rules, `font-display: swap`): add `unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF;` so English pages never fetch it.
3. Preload **on `/ar/` pages only**: pattern exists at `src/components/common/CommonHead.astro:13` (`<link rel="preload" href="/fonts/bagel-fat-one-latin-400.woff2" as="font" type="font/woff2" crossorigin />`). Either condition the preload in `CommonHead` on a new prop, or put it in `LocaleLayout` when `locale === "ar"`.
4. **Font stack wiring:** `#keyboard { font-family: monospace }` (`global.css:259`) — Arabic has no monospace tradition and monospace fallback would use the OS font; add the Arabic face to the keyboard stack for `/ar/` (e.g. `font-family: <ArabicFace>, monospace` scoped via `[lang="ar"] #keyboard` or a class from `LocaleLayout`). Also check body/heading stacks used on `/ar/` pages (`global.css:86` `'Segoe UI', Tahoma…` covers Arabic via system fonts — fine as fallback).
5. **CSP: no change** — `public/_headers` already `font-src 'self' https://fonts.gstatic.com data:`; self-hosted files pass.
6. **PWA: no change** — `astro.config.mjs` VitePWA `globPatterns` includes `woff2`, `includeAssets` includes `fonts/**`.
7. Cache: `/fonts/*` already immutable 1y in `_headers`.

---

## 6. CSS logical-property audit for RTL (kit + engine + pages)

Strategy: **convert the small physical set to logical properties** (`margin-inline-start` etc.) where the meaning is "start", and use targeted `[dir="rtl"]` overrides only where directionality is *intentional* (race track). The kit is already mostly logical (`ui.css` uses `inset-inline-*` at :135; `LocaleLayout` styles use `margin-inline: auto`; advertise.css uses `inset-inline`). Never hard-code new hex/colors; keep 390px behavior.

| File:line | Rule | RTL issue | Fix |
|---|---|---|---|
| `ui.css:64` / `:66` | `.help-trigger--floating { right: 2rem }` (+ mobile) | Help key pinned to wrong side | `inset-inline-end: 2rem` |
| `ui.css:152` | `#countdown-toolbar { padding-left: 0; justify-content: flex-start }` | `padding-left` physical; `flex-start` already flips | `padding-inline-start: 0` |
| `ui.css:180` | `.practice-level-key.key-btn { text-align: left }` | text alignment | `text-align: start` |
| `ui.css:210` | `.yt-embed-title { left: .6rem }` | badge position | `inset-inline-start: .6rem` |
| `ui.css:246` | `.fss-tip { left: 50% }` | centered — **OK, no change** | — |
| `learn.css:16` | `.learn-progress-summary { padding-left: 28px; border-left: … }` | separator bar on wrong side | `padding-inline-start` / `border-inline-start` |
| `learn.css:88` | `.learn-guidance > span { padding-left: 25px }` | same | `padding-inline-start` |
| `learn.css:117,195` | `.practice-personal-best { text-align: right/left }` | mixed alignments | `text-align: start` |
| `learn.css:151,158,197` | `margin-left: 6–9px` | spacing | `margin-inline-start` |
| `learn.css:209` | `.practice-key-map-heading > span:last-child { text-align: right }` | meta column | `text-align: end` |
| `learn.css:233,239` | `margin-left: auto / 0` | | `margin-inline-start` |
| `learn.css:247` | `.practice-level-path button { text-align: left }` | | `text-align: start` |
| `global.css:416,438` | `.dropdown-content { left: 0 }`, `.dropdown-content-item { text-align: left }` | settings dropdown (mounted on `/ar/` practice pages via `ConfigToolbar`) | `inset-inline-start: 0` / `text-align: start` |
| `global.css:272,296` | `#keyboard-overlay { left: 0 }` (full-cover, benign); iconify `margin-right: 10px` | overlay OK; icon gap | overlay no change; `margin-inline-end: 10px` |
| `global.css:708,715,718,820` | `#logo { text-align: left }`, header `margin-left: auto`, `padding-left: 15px` | header chrome — English-only header chrome on `/ar/` (per Header.astro gating), but logo/brand render everywhere | `text-align: start`, `margin-inline-start`, `padding-inline-start` |
| `global.css:1547,1568,1609,2997,3231` | toasts/faq-section pinned `right` | utilities; mostly English-only surfaces | convert opportunistically to `inset-inline-end`; low priority |
| `global.css:2027,2425,2446` | history table `text-align: left/right`, `border-left` | `/history` is noindex utility; skip for v1 | note only |
| `navbar.css:151` | mobile `.navbar-secondary-links { margin-left: auto }` | | `margin-inline-start: auto` |
| `online.css:15,21,71,77` | `.online-mode-note { padding-left; border-left }`, `margin-right: 10px`, lane `padding-right`, speed `text-align: right` | online lobby chrome rendered on `/ar/` race page | logical-property conversion (same pattern as learn.css) |
| `multiplayer.css:41,138,139,232,233,310,370,373` | `border-left` separators + `padding-left` | chat/summary separators | `border-inline-start` / `padding-inline-start` |
| `multiplayer.css:58,129,186,324,396,402,434,464,529,536,620,713–715` | `margin-left: auto` pushers | all flip correctly with `margin-inline-start: auto` | mechanical conversion |
| `multiplayer.css:177,464,508` | tables/meta `text-align: left/right` | | `start` / `end` |
| `multiplayer.css:369,384–392` | rematch-close `right: 12px`, avatar `left: 10px`, input `padding-left: 50px; padding-right: 44px` | input adornments | `inset-inline-*` + `padding-inline-start/end` |
| `multiplayer.css:476` | `.multiplayer-lobby-guide li > span { float: left }` | | `float: inline-start` |
| **`multiplayer.css:572–576`** | Race track: lane `::before { left:0; right:0 }`, `.multiplayer-track-start { left: -18px; writing-mode: vertical-rl }`, `.multiplayer-track-finish { right: -20px }`, **`.multiplayer-track-marker { left: var(--track-position); transition: left 1s linear }`** | **Progress direction is physically LTR.** In RTL a race conventionally runs right→left; the marker's `left` is driven by JS (`--track-position` 0→100%). | Deliberate-direction case: keep LTR (universally understood), **or** add `[dir="rtl"] .multiplayer-track-marker { left: auto; right: var(--track-position) }` + swap start/finish labels. **Decision point** — recommend keeping LTR direction with localized start/finish words (less JS churn, matches industry convention), but flag for review. |

Also audit at implementation time (not yet line-audited): `src/styles/results.css`, `components-page.css`, any inline `style="…left/right…"` in `Header.astro` (`LiveUserCounter` — English-only, gated), and `Footer.tsx`.

---

## 7. Multiplayer: protocol, worker, client

1. **Client protocol** — `src/lib/multiplayer/protocol.ts:23–32`: `DICTIONARIES` gains `{ id: "ar-1k", label: "العربية 1k" }` (label mirrors existing native labels like `日本語 1k`). `DictionaryKey` type derives from the array; `raceSettings()` (:38) validates automatically.
2. **Worker** — `workers/multiplayer/dictionaries.ts`: `import arabic1k from "../../src/data/words-ar-1k.json"` + add `'ar-1k': arabic1k.words` to `lists: Record<DictionaryKey, string[]>`. `raceText(count, dictionary, duration)` picks random words and space-joins them **server-side** — plain string, shaping-agnostic (shaping happens only when the client renders). Time-mode target `Math.ceil(duration/60*5000)+20` chars — unchanged, and codepoint-safe.
3. **Client rendering** — the multiplayer/online race surface reuses the same `Paragraph`/`Word` engine (live progress is per-word index), so it **inherits the §2.2 shaping fix**. Verify the online containers render inside a `dir="rtl"` ancestor on `/ar/`.
4. **Tests** — `bun test workers/multiplayer src/lib/multiplayer`: extend dictionary fixtures for `ar-1k` (raceText generation + validation rejects unknown dictionaries).
5. **Bidi details** — standings/chat mix Latin nicknames into an RTL page: browsers handle bidi runs natively; if a nickname renders awkwardly in the standings table, add `unicode-bidi: plaintext` to the nickname cell (one line, only if observed). Arabic digits in chat timestamps come from `Intl` formatting — leave Gregorian/Latin digits as-is (common in Arabic web UIs).
6. **Progress metric** — standings WPM uses the shared `/5` formula (`standings.ts:17`, `engine.ts:240` with `[...text]` codepoint spread) — no change.

---

## 8. Risks & phased implementation checklist

### 8.1 Risk register

| Risk | Severity | Mitigation |
|---|---|---|
| Per-char spans break joining (§2.2) — the core UX | **High** | Spike first (§2.2). Option A design (joined run + state layer). Fallback: render Arabic words as single runs with word-level coloring only, per-char stats from the code pipeline (accuracy still exact). |
| Caret/pipe static-position assumption wrong under RTL | Med | Spike; fallback `inset-inline-start` computed positioning. |
| `learn.css`/`multiplayer.css` physical-property regressions at 390px | Med | §6 conversion list + screenshots at 1280/390 (RTL) per AGENTS.md §1.7. |
| Shift-layer table wrong (harakat/،/؟ positions) | Med | Verify against keyboardlayout.info before shipping keymap UI; lessons avoid shift layer entirely. |
| Chrome translations machine-quality | Med (same as all Phase-B locales) | Flagged in plan §follow-ups; native review before any ad spend on the locale. |
| English byte-identity regressions | Med | Snapshot `dist/` before; `git diff` after build; font `unicode-range` guarantees no English fetch. |
| Flag choice (Saudi vs calligraphy mark) | Low | Decision point in §1.2; calligraphy glyph is the safe default. |
| Harakat typed by user mismatches stripped wordlist | Low | Document; optional harakat-insensitive comparison deferred. |
| `og:locale` choice (ar_AE vs ar_SA) | Low | Research says UAE first; revisit if content expands to Gulf-wide. |

### 8.2 Phased checklist (ordered for one writer)

**Phase 0 — Spike (decides the architecture; do not skip)**
1. Scratch branch: Arabic word hardcoded in `Word.tsx`, `dir="rtl"` on `#keyboard`; verify joining, coloring, caret, line scroll, extra letters (§2.2). Gate: GO/NO-GO on option A.

**Phase 1 — Plumbing (no UI yet)**
2. `src/data/words-ar-1k.json` from Monkeytype `arabic_10k` (§4.1 recipe) + `description` in Arabic.
3. `src/pages/api/words/[count].ts` ar-1k entry; `src/constants/wordTypes.ts` label + allowlist; `src/lib/raceWords.ts` entry.
4. `src/i18n/ar.ts` + register (`LOCALE_STRINGS`, `OG_LOCALES: ar_AE`, `BLOG_CONFIG`, `LocaleCode`, `content.config.ts` `blogAr` + `src/content/blog-ar/` skeleton).
5. `astro.config.mjs` locales + sitemap i18n; `BaseLayout` `dir` prop; `LocaleLayout` passes it (RTL_LOCALES set).
6. `src/lib/learnLocale.ts` `LearnLocale`/`LEARN_LOCALES`/`LOCALE_CONFIG` + `src/i18n/app-ar.ts` (chrome strings extracted from real `tr()` call sites).
7. `src/lib/localeSwitch.ts` (type, options, ROUTE_ROWS, blog regex) + `src/lib/localeSwitch.test.ts` updates. Run `bun test src` — green.

**Phase 2 — Layout, keyboard, lessons**
8. `src/constants/arabic101Layout.ts`, `fingerKeysAr.ts`, `fingerLessonsAr.ts` (word-filter generator, §3.5), `lessonDetailsAr.ts`; wire into `LOCALE_CONFIG`.
9. Engine changes from the spike (Word/Letter render path, pipe, hidden-input attrs `autoCorrect`/`autoCapitalize`), scoped so English rendering is untouched.
10. Arabic font: woff2 + OFL into `public/fonts/`, `fonts.css` `@font-face` + `unicode-range`, conditional preload (`CommonHead.astro:13` pattern), keyboard font stack (`global.css:259`).
11. `src/pages/ar/` tree: index, typing-test practice screen (de template), typing-practice hub + 4 finger lessons, race/ghost keyword pages, lp/, 404. `LanguageSwitch` flag branch.

**Phase 3 — RTL CSS polish**
12. §6 conversion list (ui.css → learn.css → navbar/online → global.css dropdown/header). Race-track direction decision applied.
13. Screenshots 1280 + 390 RTL states (idle/focused/blurred/error), fix overflows.

**Phase 4 — Multiplayer**
14. `protocol.ts` + worker `dictionaries.ts` + tests; `/ar/` race page end-to-end against local worker (`ws://127.0.0.1:8787` proxy already in astro.config).

**Phase 5 — Content & SEO**
15. `/ar/` blog index + starter posts; FAQ JSON-LD matching visible content; hreflang reciprocity (English counterparts declare the `ar` alternate — `localeSwitch`/`SEO.astro` data-driven).
16. Update `plan/international-expansion.md` (route table §2 + Implementation status) and fix the AGENTS.md config mismatch (either add `ar` prose or note it's not yet configured).

**Validation gates (AGENTS.md §2.5 / SKILL.md):** `bun test src` · `bun test workers/multiplayer src/lib/multiplayer` · `bun run check` · `bun run build` · `bun run check:seo` · dist link check · `/api/words/ar-1k/` returns JSON under preview · English `dist/` byte-identical to pre-change snapshot · RTL screenshots at 1280/390.

---

### Open decisions for the parent to make (not decided here)

1. Shaping strategy A (joined run + state layer) — recommended, but the spike output should confirm.
2. Race-track direction under RTL (keep LTR vs mirror) — §6 recommendation: keep LTR.
3. Flag for `LanguageSwitch` (Saudi flag vs calligraphy mark).
4. `OG_LOCALES.ar` value (`ar_AE` recommended) and home/practice slug choices for `/ar/` (from keyword table; plan §2 currently has no Arabic routes).
