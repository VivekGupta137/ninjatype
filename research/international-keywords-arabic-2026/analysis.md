# Arabic keyword research — live data (suggest + trends + site verification)

Research date: 29 November 2026. Scope: Arabic typing-test / touch-typing / typing-game keywords for the Arab-market targets: **Saudi Arabia, Egypt, UAE, Morocco, Jordan, Iraq, Kuwait** (+ Algeria as a Maghreb control). Companion to `../international-keywords-2026-11-21/deep-dive.md` §7 (first Arabic pass, UAE-only) and `plan/international-expansion.md`. Sibling documents in this folder: `technical.md` (implementation-feasibility research: locale wiring, RTL, letter-shaping) and the raw harvest data `suggest/`, `trends/arabic-trends.json`, `verify/sites.json`.

> **Status: research only — no implementation.** `ar` is **not yet** in `astro.config.mjs` `locales` (currently `en, de, fr, it, nl, no, da, sv, ja`) and no `src/pages/ar/`, `src/i18n/ar.ts`, or Arabic dictionary exists. This document defines the target set for a future `/ar/` Phase A.

## Method and limits

Built from three live sources, all harvested 29 November 2026 (corporate-network caveats as noted):

1. **Google Suggest API** (`https://suggestqueries.google.com/complete/search?client=firefox&hl=ar&gl=<GEO>&q=…`) — ~700 queries across 8 geos (`AE, SA, EG, MA, JO, IQ, KW, DZ`), incl. Arabic-letter completions and modifier expansions, plus 3 follow-up rounds for gaps discovered mid-analysis. Raw JSON: `suggest/<GEO>.json`, `suggest/round2.json`, `suggest/round3.json`, `suggest/round4-cert-jobs.json`. Suggestion order approximates popularity.
2. **Google Trends API** (`trends.google.com/trends/api`) — 5-year average interest (0–100, normalized **within each comparison set only**) and related queries (top + rising) per geo. Raw JSON: `trends/arabic-trends.json`. The 8-geo comparison 400s above 4 comparisonItems, so cross-country numbers come in two 4-geo batches and are **comparable only inside their own batch**.
3. **Direct site fetches** (title, `lang`, `dir`, digit-script census) to verify competitors and reference pages. Raw JSON: `verify/sites.json`.

Harvest script (re-runnable): `scripts/research-arabic-keywords-harvest.mjs` (`suggest|trends|verify` subcommands).

Limits: no absolute volumes (GKP validation still required); no live SERP scrape (SERP tooling blocked on the corporate network — same limitation as the 2026-11-21 research); Trends values are within-set relative only.

---

## Strategic discoveries

### 1. One Arabic tree — not per-country trees

Modern Standard Arabic (MSA) is the search language for typing queries everywhere. For most seeds the suggestion lists are **near-identical across all 8 geos** (e.g. `الكتابة باللمس` returns the same 5 suggestions in AE, DZ, EG, IQ, JO, KW, MA, SA). Country differences surface only inside a few intent clusters (see §5–§7): driving-license vs computer `الرخصة الدولية`, and city/job-related data-entry queries. **Recommendation: a single `/ar/` tree with hreflang `ar` + `x-default` → English** (§12). Country variants (ar-SA, ar-EG…) only pay off later, if/when country-specific pages exist (e.g. an Egypt ICDL page).

### 2. The money intent is English; the Arabic intent is specifically "test in Arabic"

Trends 5-y average interest, one comparison set per geo:

| Geo | `typing test` (EN) | `اختبار سرعة الكتابة` | `تعلم الكتابة على الكيبورد` |
| --- | --- | --- | --- |
| AE | **43.7** | 0 | 0 |
| SA | **55.5** | 1.4 | 1.1 |
| EG | **60.1** | 0.7 | **3.8** |
| MA | **13.6** | 0.2 | — (dactylographie 0.6) |

English typing queries out-scale Arabic ones 10–40× in every Arab market, confirming and extending the 2026-11-21 UAE finding to SA/EG/MA. But the Arabic demand that exists is **explicitly language-specific**: `اختبار سرعة الكتابة بالعربي` is the #1 related query in EG (100) and AE (Breakout since 2026-11-21, still Breakout) and #2 in SA (46). Users want to **type Arabic text**, not just an Arabic-UI English test. Cross-country relative demand (within-batch): **SA 2.9 > EG 1.5** (batch 1); **DZ 0.7 > JO 0.4 > IQ 0.2 > KW 0** (batch 2). In Egypt, learn intent (3.8) outweighs test intent (0.7) in Arabic.

Implications: (a) the `/ar/` tree must be able to run a **real Arabic-language test** (Arabic word list, RTL text) — a translated UI over English words misses the one breakout query; (b) UAE hiring/call-center intent stays on the English pages (see `../international-keywords-2026-11-21/deep-dive.md` §7).

### 3. Vocabulary — what Arabic users actually type

Corpus census over all suggest results (8 geos, ~2,050 unique suggestions):

- **`كيبورد` (transliterated "keyboard") beats `لوحة المفاتيح` 848 : 133.** Titles/H1s may use the formal `لوحة المفاتيح` in prose, but the ranking vocabulary is `على الكيبورد`.
- Language modifiers inside Arabic queries: **`بالعربي`-family ≈ 2.5–3× more frequent than `بالانجليزي`-family** in every geo (e.g. SA 94:37, AE 100:35). Both must be covered; `باللغة العربية` (98 occurrences) is the formal variant.
- Test-intent phrase set, in observed strength order: **`اختبار سرعة الكتابة`** (dominant) → **`اختبار الطباعة`** (strong variant; SA/KW/AE suggests incl. `في المؤسسة`, `10 دقائق`) → `اختبار سرعة الطباعة` (variant) → `اختبار الكتابة باللمس` (exists, low). 10FastFingers' own Arabic title uses `اختبار الكتابة`.
- Learn-intent: **`تعلم الطباعة` + `على الكيبورد/على الكمبيوتر`** is the operative cluster (SA related queries: `تعلم الطباعة على الكيبورد` 100, `تعلم الطباعة السريعة` 74, `تعلم الطباعة باللمس` 40, `برنامج تعلم الطباعة` 31, `تعلم الطباعة على الكمبيوتر` 11). Touch typing = **`الكتابة باللمس` / `الطباعة باللمس`** (primary) and **`الطباعة العمياء`** ("blind typing" — secondary; Iraq's first-form term, also `تعليم/برنامج/اختبار الطباعة العمياء` pan-Arab).
- **`الطباعة بالعشر أصابع` produced zero suggestions in all 8 geos** — a textbook-MSA term with no live search presence. Do not use it as a primary keyword (H1 prose mention is fine).
- Free/site/software/course modifiers recur: `موقع` (63), `برنامج` (82), `مجانا` (64; this spelling dominates over `مجاني` 8), `كورس` (44), `اون لاين` (28), `للاطفال` (45). Kids segment: `لعبة الكتابة للاطفال`, `لعبة تعليم الكتابة للاطفال` (suggests in all geos).
- **Spelling variants are frequent in user input**: hamza/taa-marbuta-less forms rank inside suggests (`تعلم الكتابه على الكيبورد بسرعه`, `سرعة الكتابة على الكيبورد بالعربى` with alif maqsura). Keep correct hamza spelling in titles (Google normalizes); do not target the hamza-less forms.
- The "how do I type faster" question normalizes to **`كيف تكتب بسرعة على الكيبورد`**; bare `كيف اكتب بسرعة` drags in handwriting (`بخط جميل`, `بالقلم`) — always add `على الكيبورد`.

### 4. Contaminated terms (the Arabic "Tippspiel/schreibgeschwindigkeit" list)

| Term | Contamination (from suggests) | Safe usage |
| --- | --- | --- |
| `كورس طباعة` / `دورة طباعة` | **Physical printing**: `كورس طباعة 3d`, `على الملابس`, `سلك سكرين`, `السبلميشن`, `حرارية` | `دورة طباعة على الكمبيوتر` / `تعلم الطباعة على الكيبورد` (the `على الكمبيوتر` qualifier disambiguates; JO even shows `دورة طباعه وادخال بيانات`) |
| `وظائف طباعة` | Printing jobs: `من المنزل براتب شهري`, `المصحف الشريف` (Qur'an printing), `في مصر` | Use `وظائف ادخال بيانات` (data entry — see §6) |
| `طباعة بالعربي` | AutoCAD plotting: `طباعة العربي في الاوتوكاد`, `طباعة الارقام بالعربي pdf` | `اختبار الكتابة بالعربي` / `اختبار سرعة الكتابة بالعربي` |
| `اختبار طباعة` | Printer test pages: `اختبار طباعة الالوان` | `اختبار سرعة الكتابة`; the bilingual `اختبار طباعة عربي انجليزي` variant is usable in copy |
| `الرخصة الدولية` (bare) | **Driving licence in every geo**: `الرخصة الدولية للسياقة` (MA), `نادي السيارات الرخصة الدولية` (EG), `الاماراتية` (AE) | Full name `الرخصة الدولية لقيادة الحاسوب` (suggest-preferred spelling over الحاسب الآلي) or Latin `ICDL` (see §7) |
| `كيبورد عربي` / `لوحة المفاتيح العربية` (bare) | Keyboard **app** downloads: `تنزيل`, `للاندرويد`, `apk`, `مزخرف`, `معكوس`, `فوتوشوب`, `قيمنق` | Layout content targets `لوحة المفاتيح العربية 101/102` long-tails (§8) |
| `wpm` (in Arabic contexts) | Hadith-authenticity noise (`صحة …`) in DZ/MA/AE; SA shows `wpm test`, `wpm primus`, `wpm عربي` | Display `كلمة في الدقيقة` in Arabic UI; `WPM` acronym is established (10FF/ar keeps it) |

### 5. The "10-minute test" benchmark format is a real, rising query

`اختبار سرعة الكتابة في 10 دقائق` is the **#1 related query in SA (100, rising +1,750%)** and #2 in EG (28, **Breakout**); expansions include `في 10 دقائق 250 كلمة` and `في 10 دقائق 150 كلمة` (46 + 11 + 11 + 8 corpus hits). Jordan adds `في 5 دقائق`. Product/content implication: offer 10-minute (and 1/3/5-minute) test lengths and mention the 150/250-word benchmarks; this mirrors the English "1 minute typing test" pattern already noted for the US.

Mobile is a named segment: `اختبار سرعة الكتابة بالجوال` appears in AE/EG/KW/MA/SA test suggests (and `بالجوال` variants of the بالعربي query).

### 6. Native metric: كلمة في الدقيقة (not حرف في الدقيقة)

- Live metric queries: `كم كلمة في الدقيقة` / `كم كلمة في الدقيقة تكتب` / `كلمة في الدقيقة افضل طباعة على الكيبورد` (suggests identical in SA, EG, AE, MA, JO, KW).
- **`حرف في الدقيقة` returned zero suggestions in every geo** — the characters/keystrokes metric (APM/CPM analog) is not part of Arabic search vocabulary. Do not surface a "حرف/دقيقة" primary metric.
- Verified incumbents: 10FastFingers/ar's meta keeps **"WPM"** as the unit; typingstudy/ar's lessons use `الأحرف` letter vocabulary. **Results UI: `كلمة في الدقيقة` primary, `WPM` in parentheses.** Western digits only (§11).

### 7. Certification / institutional demand (Egypt ICDL + Saudi institutes)

- **Egypt ICDL is a mass-market topic**: EG Trends `الرخصة الدولية` avg 33.9 (vs 1.6 for the typing seed) — but the related queries are dominated by the driving licence + `مطار القاهرة` (airport) noise; the computer signal is `الرخصة الدولية لقيادة الحاسوب` (14) and the Latin seeds: `icdl مصر` (شهادة icdl مصر), `كورس icdl مجانا / كامل من الصفر للاحتراف / معتمد من وزارة الاتصالات`, `امتحان icdl تجريبي / اون لاين / بالدرجات`. Verified: **icdlarabia.org 200 ("ICDL Arabia")**; icdlegypt.org + icdlegypt.com 403 → *verify externally*. Careful framing: typing speed is **not** an ICDL module — position typing practice as a complementary skill, never claim certification/recognition.
- **Saudi institutional tests are real and nameable from suggests**: `اختبار الحاسب الآلي في المؤسسة العامة للتدريب التقني والمهني` (TVTC — the public TVET body), `اختبار الطباعة في المؤسسة`, `اختبار الحاسب الآلي للتمريض`, `…المقابلة الشخصية لوظيفة وكيل ومدير مدرسة` (job-interview computer tests). This is the Arabic analog of Norway's `skrivetest jobbintervju`.
- **Data-entry jobs are the real "typing job" market**: `وظائف ادخال بيانات` (عن بعد / من المنزل / بالانجليزي), `موظف ادخال بيانات` (مطلوب / راتب / معنى), `دورة ادخال بيانات ومعالجة نصوص` (مجانا / عن بعد / اون لاين), with city modifiers `جدة`, `مكة`, `الرياض`, `عمان`, `الاردن`, `الامارات`. `الرخصة الدولية في السعودية` is rising +160% (EG related set).

### 8. Keyboard layouts: Arabic 101 vs 102(AZERTY) — with pan-Arab comparison queries

- Layout facts (verified source: en.wikipedia "Keyboard layout", Abjads → Arabic section, fetched 29 Nov 2026): the standard PC layout is Microsoft's adaptation of the classic Arabic typewriter layout ("Arabic 101"); **there is a 102-key variant and a 102-key phonetic variant that maps to AZERTY** (the Maghreb one); Apple keyboards use a different Arabic layout. Arabic Wikipedia (`لوحة مفاتيح عربية`) traces the typewriter layout to Salim Shibli Haddad (1899) and links `كتابة باللمس` as the related concept.
- **Live demand for the comparison**: `لوحة المفاتيح العربية 101`, `تخطيط لوحة المفاتيح العربية 101`, `تخطيط لوحة المفاتيح العربية 102 azerty`, and `الفرق بين لوحة المفاتيح العربية 101 و 102` — identical suggests across SA, EG, MA, DZ, AE. Plus learn-intent `تعلم الكتابة على الكيبورد azerty` (suggests in SA/EG too, strongest in DZ: also `تعلم الكتابة على الكيبورد بالفرنسية`).
- **Maghreb reality check**: in MA/DZ the typing vocabulary itself is **English** (MA: `typing test` 13.6 vs `اختبار سرعة الكتابة` 0.2) with a little French (`dactylographie` 0.6, `تعلم الكتابة على الكيبورد بالفرنسية`). Expect Maghreb traffic to land on English pages; the `/ar/` tree's Maghreb hook is the AZERTY-102 content, not the test keywords.
- `كيبورد عربي` (bare) is app-download intent (§4) — don't build layout content against it.

### 9. Competitors (verified by direct fetch, 29 Nov 2026)

| Site | Status | Title (verbatim) | Verdict |
| --- | --- | --- | --- |
| typingstudy.com/ar | 200 | "تعلم الكتابة باللمس عبر الإنترنت" | Confirmed Arabic-localized touch-typing course site; meta keywords `كتابة باللمس، تعلم الكتابة، اختبار الكتابة، اختبار السرعة، تعليم الكتابة`; renders Western digits only |
| 10fastfingers.com/ar | 200 | "10FastFingers - اختبار الكتابة والمسابقات والتدريب وألعاب الكتابة" | Confirmed Arabic UI; meta keeps "WPM"; 60-second top-200-words test format |
| typing.com/ar | 404 | "Uh Oh, 404 Error! Page Not Found" | **No Arabic interface** — gap the `/ar/` tree can take |
| www.harmash.com (هرمش) | 403 (Zscaler) at root; sitemap.xml fetched | — | **verify externally.** Brand strongly present in suggests (`هرمش تعلم الكتابة`, `هرمش للكتابة`, `هرمش الكتابة السريعة`, `هرمش للطباعة` — alongside programming queries `هرمش بايثون/جافا/html/c++`), but its 4,376-URL sitemap (fetched 29 Nov 2026) contains **no typing/keyboard section** (sections: tutorials/java/javafx/english/python/…; probes of `typing*` paths return the not-found page). Either the typing content was removed or lives outside the sitemap — confirm externally before any comparison page names it |
| ratatype.com | 403 (Cloudflare "Just a moment...") | — | Still blocked — verify externally |
| monkeytype.com, keybr.com | 200 / unreachable (no ar subdomain) | English UI | Global English-UI, no Arabic interface (Monkeytype ships an Arabic word list only) |
| اكاديمية الكتابة باللمس (SA suggest) | not fetched | — | Appears as a single SA suggestion — looks like a local Saudi academy brand; verify externally before referencing |
| تطبيق/أكاديمية الطباعة العمياء (MA suggest) | not fetched | — | Possible Arabic blind-typing app/academy brand; verify externally |
| `wpm primus` (SA suggest) | not fetched | — | Recruitment-testing association (SA hiring WPM tests); verify externally |

No Arabic-locale `aggregateRating`-style claims anywhere; competitors may be named on `/ar/lp/…` pages only after external verification.

### 10. Dialect / country cheat-sheet (what actually differs)

| Market | Signals (live suggests/trends) |
| --- | --- |
| SA | Largest Arabic typing market (2.9 batch-1). Institutional angle: `في المؤسسة` (TVTC), `wpm test/primus`. `في 10 دقائق 250 كلمة` format. |
| EG | Second (1.5). Learn > test in Arabic (3.8 vs 0.7). ICDL mass-market (§7). `اختبار سرعة الكتابة بالعربي` = 100. |
| AE | Arabic tiny (0.3); English huge (43.7). Test suggests lead with `على الكيبورد بالانجليزي`. Keep UAE money intent on English pages. |
| MA / DZ | Typing searched in **English** (13.6) not Arabic (0.2/0.7); French co-exists; AZERTY-102 is the Arabic-content hook; `تعلم الطباعة الحرارية` printing contamination in DZ. |
| JO | `في 5 دقائق` variant; `دورة طباعه وادخال بيانات`; `الرخصة الدولية الاردنية` (driving) + `للمعلم`; bare `عربي` without article in test queries. |
| IQ | **`الطباعة العمياء`** prominent; colloquial preposition `في الكيبورد`; bare `عربي` forms. |
| KW | Mirrors SA (`اختبار الطباعة` cluster incl. `العمياء`, `في المؤسسة`-style variants); near-zero Arabic Trends volume (batch-2 0). |

### 11. Arabic numerals choice: Western digits

Suggest corpus digit census: **66 Western (`0-9`) occurrences, 0 Eastern Arabic-Indic (`٠-٩`)** — e.g. `في 10 دقائق`, `250 كلمة`, `60 ثانية`. Both verified Arabic-localized incumbent sites render Western digits only. **Use Western digits in all `/ar/` UI, metadata, and content.**

### 12. RTL notes for later phases (Phase B/C prerequisites, research-level)

- `dir="rtl"` on `<html>`; CSS logical properties per AGENTS.md §1.1/§3.5.
- Arabic input needs no IME (unlike Japanese) — the keyboard is direct. Lessons must map the **Arabic 101** layout (with a 102/AZERTY note for Maghreb users); letters join contextually but are typed as standard Unicode characters, so a top-frequency Arabic word list (see `../international-keywords-2026-11-21/dictionaries.md` for the 1k-list pattern) is the main dictionary prerequisite for the breakout `بالعربي` test intent.
- Keyboard-visual vocabulary from typingstudy/ar: `الأحرف الكبيرة` (capital letters), `لوحة المفاتيح الرقمية` (numpad).

---

## Corrected keyword targets (replaces the 2026-11-21 analysis.md §10 bands)

Volume proxy = Trends avg interest (within-set) + suggest presence/order. Absolute volumes still require GKP validation.

| Intent | Primary targets (verified suggest phrasing) | Secondary / segment | Avoid |
| --- | --- | --- | --- |
| Test | `اختبار سرعة الكتابة` (+ `بالعربي`, `على الكيبورد`, `في 10 دقائق`, `في الدقيقة`, `بالجوال`) | `اختبار الطباعة` (incl. `في المؤسسة`, `باللمس`, `العمياء`), `اختبار سرعة الطباعة`, `موقع اختبار سرعة الكتابة بالعربي`, Latin `typing test arabic (keyboard)` | `اختبار طباعة` (printer), bare `الرخصة الدولية` |
| Learn | `تعلم الطباعة على الكيبورد`, `تعلم الطباعة على الكمبيوتر`, `الكتابة على الكيبورد` (+ `باللغة العربية`, `بسرعه`, `كالمحترفين`, `للمبتدئين`) | `الكتابة باللمس`, `الطباعة باللمس`, `الطباعة العمياء`, `طريقة تعلم الطباعة`, kids `لعبة تعليم الكتابة للاطفال` | `الطباعة بالعشر أصابع` (zero suggests), bare `كورس/دورة طباعة` |
| Games | `لعبة الكتابة السريعة على الكيبورد باللغة العربية`, `لعبة الكتابة`, `لعبة الكتابة للاطفال` | `لعبة تعلم الطباعة على الكمبيوتر` | `العاب الكتابة بالعربي` (zero suggests) |
| Layout | `الفرق بين لوحة المفاتيح العربية 101 و 102`, `تخطيط لوحة المفاتيح العربية 102 azerty`, `تعلم الكتابة على الكيبورد azerty` | `لوحة المفاتيح العربية مع الشكل` | bare `كيبورد عربي` (apps) |
| Info/blog | `متوسط سرعة الكتابة في الدقيقة`, `كم كلمة في الدقيقة`, `كيف تكتب بسرعة على الكيبورد`, `اختبار سرعة الكتابة في 10 دقائق 250 كلمة` | `كلمة في الدقيقة بالانجليزي` | `wpm` bare (hadith noise), `حرف في الدقيقة` (unused) |
| Jobs / cert | `وظائف ادخال بيانات عن بعد`, `موظف ادخال بيانات راتب`, `دورة ادخال بيانات ومعالجة نصوص`, `امتحان icdl تجريبي` (EG) | `اختبار الحاسب الآلي في المؤسسة العامة للتدريب التقني والمهني` (SA), `دورة طباعه وادخال بيانات` (JO) | `وظائف طباعة` (printing), bare `الرخصة الدولية` |

## Recommended routes & slugs (latinized per AGENTS.md §3.2)

Slugs are Latin (RTL slugs create BiDi/maintenance problems and Arabic-script slugs were ruled out by AGENTS.md §3.2 "Japanese and Arabic slugs stay latinized"). Because Arabic users never search in transliteration (unlike Japanese romaji), transliterated slugs (`ikhtibar-surat-al-kitaba`) would carry **zero** keyword value — so the `/ja/` precedent applies: short generic Latin slugs, with the Arabic keyword carried by title/H1/H2/meta/FAQ content. Arabizi (Franco-Arab, e.g. `3arabi`) appears nowhere in the typing suggests — no volume to chase.

| Page | Recommended slug | Title/H1 keyword (native) | Rationale |
| --- | --- | --- | --- |
| Home | `/ar/` | اختبار سرعة الكتابة + تعلم الطباعة hub | One landing serves all Arab countries (§1) |
| Practice/test screen | `/ar/typing-test/` | اختبار سرعة الكتابة بالعربي | `typing-test` is the AGENTS.md §3.2 example slug for `/ar/`; Arabic word list defaults here (`LocalePracticeInit` pattern) so the breakout `بالعربي` intent is served on-page |
| Learn hub | `/ar/learn-typing/` | تعلم الطباعة على الكيبورد (الكتابة باللمس) | Mirrors `/ja/typing-practice/` pattern; finger lessons at `/ar/learn-typing/{pointer,middle,ring,pinky}/` per the existing locale template |
| Ghost race (Phase B) | `/ar/typing-race/` | سباق الكتابة | — |
| Multiplayer race (Phase B) | `/ar/multiplayer-typing-race/` | لعبة الكتابة السريعة على الكيبورد | Matches the games cluster (`على الكيبورد` + `باللغة العربية`) |
| Blog index + posts | `/ar/blog/` | مدونة NinjaType | Same `[slug]` pipeline as other locales (`blog-ar` collection) |
| Comparison pages | `/ar/lp/{competitor}-alternative/` | بديل {competitor} | Only after external verification (§9) |
| 404 | `/ar/404/` | — | Follows other locales |

Alternates considered and rejected: transliterated Arabic slugs (`/ar/ikhtibar-surat-al-kitaba/` — unsearchable, unreadable); Arabic-script slugs (explicitly excluded by AGENTS.md); Arabic dictionary-verb forms (`kitaba`, `tabaa`) — ambiguous transliterations, no suggest presence.

## hreflang recommendation

- **`ar` (bare) + `x-default` → English**, exactly like `en` on the English tree. Justification: MSA content is identical for all countries (§1), Google supports bare `ar` for undifferentiated language content, and per-country hreflang without per-country pages risks Google treating the alternates as unmapped.
- `og:locale` default for the tree: **`ar_SA`** (Saudi Arabia is the largest Arabic typing market per the cross-geo data; UAE `ar_AE` is the defensible alternative if business priority wins).
- Do **not** emit ar-AE/ar-EG/ar-SA self-referencing alternates until country-specific pages exist (candidate: an Egypt ICDL companion page, which could then carry `ar-EG`).

## Blog post topics (6)

1. **كم كلمة في الدقيقة يكتب الشخص العادي؟ متوسط سرعة الكتابة على الكيبورد** — average-speed explainer with a beginner/pro table (`متوسط سرعة الكتابة في الدقيقة`, `كم كلمة في الدقيقة`).
2. **اختبار سرعة الكتابة في 10 دقائق: كيف تستعد لاختبار الـ250 كلمة** — the rising benchmark format (SA +1,750%, EG Breakout); NinjaType's 10-minute mode as the practice tool.
3. **الفرق بين لوحة المفاتيح العربية 101 و 102 — وأي تخطيط تناسبك؟** — the verified pan-Arab layout comparison query; includes the AZERTY-102/Maghreb case.
4. **خطة 4 أسابيع لتعلم الطباعة باللمس — الكتابة دون النظر إلى لوحة المفاتيح** — touch-typing method using the `تعلم الطباعة`/`الكتابة باللمس` cluster (Egypt-heavy learn intent).
5. **اختبارات الكتابة في الوظائف والمؤسسات: من اختبار الطباعة في المؤسسة إلى إدخال البيانات** — Saudi TVTC/institutional tests + data-entry job prep (`وظائف ادخال بيانات عن بعد`, `اختبار الحاسب الآلي`).
6. **الكتابة بالعربي مقابل بالإنجليزي على الكيبورد: لماذا العربية أصعب وكيف تتحسن** — serves the `بالعربي` vs `بالانجليزي` duality, keyboard switching, RTL text behaviour.

Alternate/backlog: `لعبة تعليم الكتابة للأطفال` (kids), `الرخصة الدولية ICDL في مصر: هل الطباعة جزء من الامتحان؟` (honest explainer — typing is not an ICDL module; verify Egypt sources externally first).

## Next validation steps

1. GKP volumes (country-filtered SA/EG/AE) for the corrected target list above — no content build before that.
2. Live SERP check per primary keyword (`اختبار سرعة الكتابة بالعربي`, `تعلم الطباعة على الكيبورد`, `الفرق بين لوحة المفاتيح العربية 101 و 102`) from a non-corporate network or SERP API — proves who ranks, not just who exists.
3. External verification queue: harmash.com typing content (removed or moved?), ratatype.com, icdlegypt.org/com, `اكاديمية الكتابة باللمس`, `تطبيق الطباعة العمياء`, `wpm primus` association.
4. Dictionary prerequisite: source an Arabic top-1k frequency list (the `dictionaries.md` pattern) before any `/ar/` practice page ships — the breakout `بالعربي` query cannot be served by English words.
