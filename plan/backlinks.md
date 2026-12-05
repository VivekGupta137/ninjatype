# Backlink Building Plan — ninjatype.com

Status: **in progress** (researched 2026-12-05). Progress is tracked in §7.

Goal: grow the free backlink profile (review presence, dofollow article links, niche guest posts, brand mentions) without paying for links — all white-hat, no link schemes (Google link-spam policy).

---

## 0. Ground rules

- Free = time cost, not money. No paid placements, no link exchanges in bulk, no PBNs, no comment/forum link drops with keyword anchors.
- **Every platform gets verified before investing time** (§5 checklist). A dofollow link on a `noindex` page is worth zero.
- One relevant high-DR link beats hundreds of junk links. Prioritize by DR × relevance.
- DRs below were reported by third-party lists in late 2026 — they drift. Re-check before big efforts.

---

## 1. Review & listing sites (where we add/get reviews)

Big review platforms → trust signals, AI citations, referral traffic. Free profile links are mostly nofollow — that's expected; the listing itself is the value.

| Site | DR | Link | Cost | Notes / status |
|---|---|---|---|---|
| SourceForge (sourceforge.net) | 93 | Dofollow | Free | 23M visits/mo, biggest B2B software catalog |
| Product Hunt (producthunt.com) | 92 | Nofollow/UGC | Free | Launch from a personal maker account; no vote rings |
| Trustpilot | ~92 | Nofollow | Free | Business profile + review collection |
| G2 (g2.com) | 90 | Mixed | Free | Claimed profile, 3–5 day review; B2B only |
| Capterra / GetApp / Software Advice | ~90 | Nofollow | Free | Same owner as G2 — one pipeline covers all four |
| AlternativeTo (alternativeto.net) | ~85 | Nofollow | Free | ⭐ Highest relevance: add NinjaType to "alternatives to typing.com / Monkeytype" lists. Free queue is months long ($5 fast-tracks — optional) |
| Slashdot (slashdot.org) | 88 | Nofollow | Free | Tech news aggregator listing |
| TrustRadius | ~85 | Nofollow | Free | B2B reviews |
| SaaSHub (saashub.com) | ~70 | Dofollow-ish | Free | Featured tier $99/mo (not needed) |
| SoftwareSuggest, SaaSworthy | 60–75 | Mixed | Free | Secondary B2B review listings |

Vendor-side reality check ([SaaSCity, Oct 2026](https://saascity.io/software-review-sites)): only 2 of 16 review-site free profiles give a followed link. Do it for traffic + trust, not PageRank.

**Verification sources:** [Tracert (verified Nov 2026)](https://tracert.site/routes/saas-review-sites-free-listing) — free listings confirmed on G2, Capterra, TrustRadius, AlternativeTo, SaaSHub, SourceForge, Product Hunt.

### 1b. Launch/startup directories (batch submissions)

Median DR 39, many dofollow. Prepare once: tagline, 150-word description, logo, 2 screenshots — every form asks the same thing (~6 min each; historical hit rate ~36% of attempts get listed).

Verified databases to work through (top ~20 first):

- [IndieTide free launch directories](https://indietide.com/launch-directories/free) — 87 sites, 86 free, 61 dofollow, median DR 39
- [ProductsFarm DR 70+](https://productsfarm.com/directories/high-dr) — 56 sites, 95% free, 36% dofollow
- [Ideaproof review platforms](https://ideaproof.io/launch-directories/type/review-platforms) — 48 platforms, 22 with DR 70+
- [Smol Launch](https://smollaunch.com/directories) — 388 directories, 172 free routes
- [BuiltByIndies DR-ranked](https://builtbyindies.com/blog/launch-directories-database-2026) — 1,311 platforms ranked by DR

Repeatedly recommended names: Tiny Startups, MicroLaunch, PeerPush, FoundrList, Huzzler, Startup Stash, SaaSworthy, Uneed (free queue ~50 days), Future Tools, Show HN, AlternativeTo.

⚠️ Dofollow claims vs. live pages often disagree ([ProductPerch, Oct 2026](https://productperch.com/guides/dofollow-launch-directories/)) — inspect a live listing's `rel` before submitting.

---

## 2. Article platforms (we write & publish)

### 2a. Dofollow-confirmed — publish here for link equity

| Platform | DR | In-article link | Notes |
|---|---|---|---|
| DEV.to | 90–91 | Dofollow | Best SEO pick. Supports **canonical URL** → point at original post on ninjatype.com |
| Substack | 91–93 | Dofollow | No `rel` on body links (verified); newsletter network |
| Blogger | ~94 | Dofollow | Verified: 52 in-post links, none nofollow |
| Tumblr | ~93–99 | Dofollow | Verified live; short-form posts |
| WordPress.com | ~94 | Dofollow (reported) | Verify on a test post first |
| Hashnode | 71–83 | Dofollow | Dev-focused; supports canonical URL |
| LiveJournal | ~92 | Dofollow | Instant approval; long-form |
| GitHub Pages | ~91 | Dofollow | Static microsite for linkable assets (e.g. typing-stats pages) |

### 2b. Nofollow — distribution, traffic & AI citations only

| Platform | DR | Link | Use |
|---|---|---|---|
| Medium | 94–96 | ugc nofollow | Big audience; supports canonical → set to ninjatype.com |
| LinkedIn Articles | 98 | nofollow | No ranking credit; **Newsletters get every edition indexed**; real value = meeting editors who link from their own sites |
| HackerNoon | 87–88 | ugc | Tech readership; "how I built" stories |
| HubPages | 87 | nofollow | Evergreen how-tos |
| Vocal Media | 82 | nofollow | Secondary |
| Quora / Reddit | 91 / 97 | nofollow | Answer typing questions; profile links; referral traffic |

### 2c. Skip for SEO (verified downgrades)

- **Write.as** — nofollows links even on Pro accounts (Nov 2026, anti-spam)
- **Telegra.ph** — nofollows everything; manipulates `rel` via script (page-source checks lie — check rendered DOM)
- **Notion** — DR 83 but `noindex` pages → followed link worth nothing

### 2d. Publishing workflow (canonical-first)

1. Publish every article **on the NinjaType blog first** — we own the asset.
2. After 1–2 weeks, republish on DEV.to + Hashnode with `canonical_url` → ninjatype.com (equity flows to our domain, no duplicate-content dilution).
3. Republish on Substack/Blogger/Tumblr with a distinct intro (no canonical support).
4. Medium (canonical) / LinkedIn / HackerNoon last — pure distribution.
5. Vary intros and structure per platform; never spin content word-for-word.
6. Verify each post: rendered-DOM `rel` check + indexability (`noindex` check, then `site:` lookup after a week).

---

## 3. Guest-post targets (pitch an article, niche-relevant)

Education (best fit for a typing site):
- eLearn Magazine — DR 91, live "Write for Us"
- Edutopia — DR 84 (George Lucas Educational Foundation)
- ProProfs — DA 87, explicit education guest-post page (~15M visitors)
- EduGorilla — DR 74

Productivity / tech / marketing:
- CoSchedule — DR 80+ (productivity & marketing)
- SitePoint — DR ~85 (tech)
- ProjectManagers.net — productivity/business software
- Moz Blog — DA 91 (SEO/marketing angle)

Curated verified lists to mine (re-verified 2026, PBN-filtered):
- [Setproduct's 35 sites](https://www.setproduct.com/blog/guest-posting-opportunities)
- [GuestPostLive's 112 with emails](https://guestpostlive.com/free-guest-post-sites-2026/)
- [SEO Sandwitch's 100 US publications](https://seosandwitch.com/usa-guest-posting-sites/)
- [GuestPostUK's 500+ list](https://guestpost.uk/500-guest-posting-sites-list-free-paid-instant-approval-blogs-2026/)

---

## 4. Other free link sources (ongoing)

- **Unlinked brand mentions** — Google Alerts for "NinjaType" (+ misspellings); short email asking to add the link. Fastest real links.
- **Broken link building** — find dead links on typing/education resource pages; suggest our page as replacement.
- **Resource-page inclusion** — search `typing practice + useful resources`, `typing + links`; pitch.
- **Partner/supplier links** — ask sites we have a relationship with.
- **Linkable assets (the long game)** — original data NinjaType can produce: typing-speed statistics (by profession/age/country), WPM benchmarks, keyboard-layout studies. Editors cite data, not homepages.
- **Free tools as link magnets** — NinjaType's structural advantage; every small tool (WPM converter, certificate generator) is citable.

### 4b. Testimonial link building (high-ROI, underused)

Give an honest testimonial for a tool NinjaType actually uses → the vendor publishes it with a link to us on their (often high-DR) site. The publisher controls the link; a link counted = one pointing to the customer's own site ([RhinoRank counted 10 vendor pages](https://www.rhinorank.io/blog/testimonial-link-building/)).

1. Inventory every paid tool NinjaType uses (hosting, email, analytics, design, fonts, agencies).
2. Keep only ones we'd genuinely recommend (FTC Endorsement Guides: honest opinion only — never exaggerate, never write for unused products).
3. Check they have a testimonials/case-studies page **that links out to contributors** (skip step = wasted pitch).
4. Send a short, specific quote to their marketing team: problem → concrete result → our name + site.
5. Sort survivors by DR; aim for homepage/contextual placements.

### 4c. Journalist requests / digital PR (press links = highest DR)

Respond to reporter queries as a "typing/keyboard/edtech expert" (we have real usage data to cite). Free routes in 2026 ([JournoRobo comparison](https://journorobo.com/blog/haro-alternatives)):

- **HARO** (now owned by Featured) — free for sources, 3× daily email digests
- **Qwoted** — free tier; business/tech outlets
- **Source of Sources** (Peter Shankman) — free curated email
- **SourceBottle** — free; AU/UK/US/CA call-outs
- **MentionMatch** (formerly Help a B2B Writer) — B2B queries
- **JournoRobo / #journorequest** on X — free public-request alerts

Angle ideas: "average typing speed of developers vs writers (from our data)", "why QWERTY survived X years", "ergonomic keyboard trends".

### 4d. Profile & citation sites (entity signals, not equity)

Create/maintain complete profiles: Crunchbase (DR 90), LinkedIn Company Page (DR 98), Google Business Profile, GitHub org, Gravatar, about.me, GoodFirms, Clutch. [Verified Nov 2026](https://fenn.sh/blog/high-dr-profile-links-dofollow-vs-nofollow): GitHub/Gravatar/about.me/DEV profiles are all nofollow or ugc (Linktree is a rare dofollow exception). Do these once for **brand-mention consistency and knowledge-graph signals** — don't count them as ranking links. Working list: [Digital Soules' 77 live-checked profiles](https://digitalsoules.com/profile-submission-sites/).

### 4e. Design galleries (NinjaType's keycap UI is the asset)

The typing-test UI is unusually distinctive (keycap aesthetic) — submit it:

| Gallery | DR | Cost | Notes |
|---|---|---|---|
| Land-book (land-book.com) | ~80 | Free | Curated by taste; dofollow on feature; up to a month review, silence = rejection |
| One Page Love (onepagelove.com) | 79 | Free (paid fast-track) | Dofollow; needs a one-page-style presentation |
| Minimal Gallery (minimal.gallery) | ~60 | Free | 1–2 week review, most rejected — retry with next project |
| Behance / Lapa Ninja | 90+ / ~70 | Free | Portfolio case-study of the UI |

([28 galleries, 14 free — anslation](https://www.anslation.com/builder/backlinks/design-showcases); [rules per gallery — Venture List](https://venturelist.app/guides/website-design-galleries)) Referral traffic from designers is a bonus.

### 4f. Developer & community links (dofollow, niche-relevant)

- **GitHub awesome lists** — PR NinjaType into `awesome-*` typing/productivity lists (~95 relevant lists; high-authority dofollow). Search GitHub for `awesome typing`.
- **StackShare** (DR 72, dofollow, free) — list NinjaType in tech-stack profiles.
- **Slant.co** (DA 58, nofollow, free) — community-curated comparisons; add to "best typing practice sites".
- **LibHunt / DevHunt** (DR 45, dofollow) — submit via GitHub PR.
- **Indie Hackers** — post the NinjaType build story + milestones; genuine participation only.
- **Show HN + alternatives** — [dailydotdev/awesome-show-hn-alternatives](https://github.com/dailydotdev/awesome-show-hn-alternatives) catalogs aggregators, dev communities, newsletters, subreddits.
- **Best tested databases:** [wavegrain/awesome-launch-directories](https://github.com/wavegrain/awesome-launch-directories) (took one real product to 469 sites in Nov 2026, recorded actual submission outcomes incl. live-link results), [sherotree/free-backlink-sources](https://github.com/sherotree/free-backlink-sources) (284 rows, 270 free), [xFerdino/first-1000-users-guide](https://github.com/xFerdino/first-1000-users-guide) (173 channels, rules checked).

### 4g. Blog & indie-web directories (small DR, trivial effort)

Requires an RSS feed (NinjaType blog has one):

- **ooh.directory** — free submission, human-curated blogs ([suggest form](https://ooh.directory/suggest/))
- **BlogHub** (bloghub.app) — free blog/newsletter directory
- **indieblog.page** — DR 35, free, dofollow homepage link
- **theindex.fyi** — meta-index of 38 indie-web directories, most accepting submissions
- **Kagi Small Web** — submit the blog to Kagi's Small Web feed (DR 79, discovery play)

---

## 5. Platform verification checklist (before investing time in any site)

1. Open a live listing/article on the platform (not their marketing page).
2. Inspect the link to the product/site: no `rel` (or no nofollow/sponsored/ugc) = dofollow.
3. Confirm the page is indexable: no `noindex` meta/headers.
4. After publishing, confirm Google indexes it within ~1 week (`site:platform.com` or `cache:`).
5. Check the directory/article site itself is indexed and not a PBN: Wayback history without topic jumps, real author bios, no "dofollow links for money" offers ([2-minute check](https://digitaltreed.com/technology-blogs-write-for-us)).
6. Check the rendered DOM, not page source (scripts add/remove `rel` — e.g. Telegra.ph).

Sobering baseline: a probe of 18 "free backlink" channels found **0 passed link value** and 3 served `noindex` ([2pizza.team](https://2pizza.team/tools/backlink-channels)) — hence this checklist.

---

## 6. Priority order (first sprint)

1. Prepare kit: tagline, 150-word description, logo, screenshots.
2. Review platforms: AlternativeTo → SourceForge → G2/Capterra → Trustpilot → Product Hunt (account warm-up first).
3. Launch-board batch: top ~20 from IndieTide free list (verify `rel` per site).
4. Articles: publish 1 pillar post on the blog → canonical republish on DEV.to + Hashnode → Substack + Blogger versions.
5. Set Google Alerts for brand mentions; convert any unlinked mention same week.
6. Pitch 2 education guest posts (ProProfs, eLearn Magazine).
7. Testimonial sweep: list tools we pay for → 3 testimonial pitches.
8. Sign up: HARO/Featured + Qwoted free tiers; answer 1–2 relevant queries/week.
9. Submit the blog to ooh.directory, BlogHub, indieblog.page (15 min total).
10. Design-gallery submissions (Land-book, One Page Love, Minimal Gallery) after the next UI polish pass.
11. PR NinjaType into 2–3 GitHub `awesome-*` lists + StackShare.
12. Quarterly: re-check directory `rel` attributes (policies change), re-run the checklist on new targets.

## 7. Tracking table (fill as we go)

| Date | Platform | Type (review/article/directory/guest post) | URL submitted | Live URL | Link type (checked) | DR | Indexed? |
|---|---|---|---|---|---|---|---|
| 2026-10-28 | DEV.to | Article (launch post: "I built NinjaType: open-source typing practice with per-key feedback") | — | https://dev.to/vivek_gupta_09ca2a9643bf2/i-built-ninjatype-open-source-typing-practice-with-per-key-feedback-3ck3 | Dofollow (verified in rendered DOM: outbound ninjatype links carry only `rel="noopener noreferrer"`; artifacts in `artifacts/devto/`) | 90–91 | |
| ~2026-11 | AlternativeTo | Review listing (alternatives to typing.com / Monkeytype) | submitted from account | pending — free queue is months long (§1) | Nofollow (expected) | ~85 | |
| 2026-11-27 | ninjatype.com | Pillar post published first (§2d): "How to Improve Typing Speed: A 4-Week Practice Plan" | `src/content/blog/improve-typing-speed.md` | https://www.ninjatype.com/blog/improve-typing-speed/ | Canonical asset we own | — | |
| 2026-12-05 | Substack | Article draft (4-week practice plan, distinct intro) | `drafts/substack-improve-typing-speed.md` | not published yet | Dofollow expected (§2a — verify rendered DOM after publish, §5) | 91–93 | |
| 2026-12-05 | Hashnode | Article draft (4-week practice plan; set canonical → pillar post on publish) | `drafts/hashnode-improve-typing-speed.md` | not published yet | Dofollow expected (§2a — verify rendered DOM after publish, §5) | 71–83 | |
| 2026-12-05 | Tumblr | Article draft, long-form (4-week practice plan; plus short-form `drafts/tumblr-86-wpm.md`) | `drafts/tumblr-improve-typing-speed.md` | not published yet | Dofollow expected (§2a — verify rendered DOM after publish, §5) | 93–99 | |
| 2026-12-05 | DEV.to | Article (original, no canonical needed: "How NinjaType runs real-time multiplayer races on Cloudflare's free tier") | `drafts/devto-multiplayer-durable-objects.md` | https://dev.to/vivek_gupta_09ca2a9643bf2/how-ninjatype-runs-real-time-multiplayer-races-on-cloudflares-free-tier--g3 | Dofollow expected — same platform as the Oct post, verified there (outbound links carry only `rel="noopener noreferrer"`); re-verify this post's DOM when direct fetch is available | 90–91 | |
| 2026-12-05 | HackerNoon | Article (builder story: "Your Typing Test Is Lying to You" — canonical → `/blog/typing-analytics-explained/` if submission form offers it) | `drafts/hackernoon-typing-measurement.md` | published — live URL not found by search yet (HackerNoon can sit in editorial review / index slowly; add URL when known) | UGC nofollow expected (§2b — goal is readership + AI citations, not link equity); `site:hackernoon.com` lookup after ~1 week (§5) | 87–88 | |

Note: DEV.to post (2026-10-28) is an original launch story, not a syndication of the 4-week pillar post — no canonical needed; no duplicate-content overlap. Pillar → syndication order satisfied for the 4-week article (blog 2026-11-27 → drafts 2026-12-05).

---

## 8. Reference sources

- Ahrefs framework: Add / Ask / Earn / Buy — https://ahrefs.com/blog/how-to-get-backlinks/
- Semrush tactics (2027 update) — https://www.semrush.com/blog/how-to-get-backlinks/
- Respona top-10 free strategies — https://respona.com/blog/how-to-get-free-backlinks/
- Dofollow checks: https://fenn.sh/blog/publish-articles-for-dofollow-backlinks · https://theguidex.com/insights/article-submission-sites · https://wheretosubmit.org/guides/substack-alternatives
- Review-site vendor check: https://saascity.io/software-review-sites · https://tracert.site/routes/saas-review-sites-free-listing
- Directory databases: https://indietide.com/launch-directories/free · https://productsfarm.com/directories/high-dr · https://smollaunch.com/directories
- Indexability warning: https://2pizza.team/tools/backlink-channels
- Testimonial building: https://www.rhinorank.io/blog/testimonial-link-building/ · https://outreachdesk.com/testimonial-link-building/
- HARO alternatives: https://journorobo.com/blog/haro-alternatives · https://www.newsprint.com/research/pr-software/journalist-requests/
- Profile-link rel checks: https://fenn.sh/blog/high-dr-profile-links-dofollow-vs-nofollow · https://digitalsoules.com/profile-submission-sites/
- Design galleries: https://venturelist.app/guides/website-design-galleries · https://www.anslation.com/builder/backlinks/design-showcases
- Tested launch DBs: https://github.com/wavegrain/awesome-launch-directories · https://github.com/dailydotdev/awesome-show-hn-alternatives · https://github.com/sherotree/free-backlink-sources
- Indie-web directories: https://ooh.directory/suggest/ · https://bloghub.app/ · https://theindex.fyi/ · https://indieblog.page/faq
