# Teacher classrooms (`/teacher/`)

Status: In implementation (8 parallel workers; marketing page, SEO, docs and legal copy done in the marketing task). Pricing/tier decisions signed off 2026-11-29. Needs account + history sync (exists: `src/server/account/*`, Turso/D1 migrations in `db/account-migrations/`, `src/lib/historySync.ts`).

Note: `plan/pro-monetization.md` no longer lists "team dashboards" under *Not planned*; it carries a Teacher tier note.

## 1. Goals / non-goals
- Teachers get a free-to-start dashboard: roster, per-student metrics, full analytics (same as `/history/`), curated challenges, private feedback.
- Students (free **or** Pro) join with a code, opt in to sharing, can leave or switch any time.
- Non-goals v1: grading/LMS integration (Google Classroom, Canvas), parent accounts, chat, certificates, under-13 accounts (see Privacy), multi-teacher per student.

## 2. Decisions to sign off
| # | Decision | Recommendation |
|---|---|---|
| 1 | Who is a teacher? | A separate **Teacher tier**, independent of student Free/Pro. Any signed-in account can upgrade to it (see section 2a). No teacher verification; abuse handled by report + remove tools. |
| 2 | Student needs Pro? | No. Sharing is a separate feature from Pro history sync; a student's own plan has no effect on teacher features. Shared sessions are uploaded to the teacher link only, independent of `synced_session`. |
| 3 | One teacher at a time | DB-enforced: partial unique index on active links per student. Joining a new teacher auto-unlinks the old one after a confirm dialog. |
| 4 | Class vs teacher | v1: one **join code per teacher** (a "class" = the teacher roster), optional free-text `group` label per student. Multiple classes is v2. Keeps "one instructor at a time" simple. |
| 5 | Sharing granularity | Student chooses: **Share progress** (continuous; new sessions auto-forward). **Exception (signed off): challenge results always report to the teacher**, even with general sharing off; the student is told before starting with an on/off toggle, plus one-time "Send history so far" (backfill, default last 90 days, student can pick "all"/"none"). |
| 6 | Join approval | Code join = pending until teacher approves (default), toggle "auto-accept" in settings. Prevents code leaks adding strangers into rosters; students see exactly who they are joining before confirming. |
| 7 | Minors | Terms: students under 13 may not sign up. 13-17: show a consent notice. Needs legal review before launch (COPPA/GDPR-K). Teacher must accept a "I am authorised to instruct these students" checkbox. |

## 2a. Teacher tier and pricing (signed off)
| Plan | Price | Limits |
|---|---|---|
| Teacher Free | $0 | Up to **3 active students**, all core features (dashboard, per-student analytics, challenges, feedback) |
| Teacher Premium | **$5.99/mo**, **$50/yr** (about 30% off, ~2 months free) | Unlimited students (fair-use cap 500 per account), CSV export, multiple groups |
| School licence | Contact us (no self-serve) | Multi-teacher admin, bulk roster, invoice billing; handled via a `/teacher/#schools` contact form (reuse advertiser form pattern) and a manual `grant` in the DB |
- Entitlement is decided server-side only: `teacher_plan` on `/api/me` = `none | free | premium | school`, `studentLimit`. Billing reuses the existing Dodo subscription flow and `source: "dodo" | "grant"` (school = grant). New tables: `teacher_subscription` (mirrors `ad_order` subscription columns: provider_subscription_id, billing_status, billing_period_end, cancel_at_period_end).
- "Upgrade to teacher" is an account action (any Free/Pro user): create `teacher_profile` -> lands on Teacher Free immediately (no card). Premium is an upgrade inside the dashboard and on `/teacher/`.
- Limit enforcement: count `active` + `pending` links per teacher. Pending requests beyond the limit stay pending with a teacher-side "Upgrade to approve" prompt; students see "Waiting for teacher" (never a billing detail). Auto-accept stops at the limit.
- Downgrade/lapse (Premium ends or cancel): existing links are **never deleted**. Teacher keeps the 3 oldest-active (or a chosen 3) as writable; the rest become `paused` (read-only roster entry, ingest still stored for 30 days grace, no new challenges/feedback). Upgrading again restores them. Students of paused links see a neutral "Your teacher's plan is limited" note and can still leave.
- Pricing UI: Free vs Premium vs School table on `/teacher/`, usage meter ("2 of 3 students") in dashboard header, upgrade modal when adding the 4th. Add FAQ items on pricing, limits, what happens at downgrade.
- **No trial** for Premium (signed off): Teacher Free (3 students) is the try-before-you-buy path. Do not reuse the Pro 7-day trial flow.
- Tax/refund/terms follow the existing Dodo checkout config; update terms page.

## 3. Data model (new migration `db/account-migrations/0009_teacher.sql`)
```
teacher_profile(user_id pk -> user, display_name, school text null, join_code text unique, auto_accept int default 0, code_rotated_at, created_at)
teacher_link(id pk, teacher_id -> user, student_id -> user, status in ('pending','active','paused','removed','left'),
  group_label text null, nickname text null,           -- teacher-side alias
  share_enabled int default 0, share_since int,        -- student consent + backfill cutoff
  requested_at, accepted_at, ended_at, ended_by in ('student','teacher'))
  unique index on (student_id) where status in ('pending','active')   -- one instructor at a time
teacher_session(link_id, session_id, ts, data json, server_at, pk(link_id, session_id))  -- copy of shared sessions, append-only
  -- copy (not a view over synced_session) so free students work and unlinking can purge cleanly
challenge(id, teacher_id, title, instructions, kind in ('words','text','quote','lesson'), payload json,
  target_wpm int null, target_accuracy int null, min_duration int null, due_at int null,
  audience in ('all','selected'), status in ('draft','active','closed'), created_at)
challenge_target(challenge_id, link_id)                        -- when audience = selected
challenge_result(challenge_id, link_id, session_id, best bool, completed_at)  -- derived on ingest
feedback(id, link_id, author in ('teacher','student'), body, session_id null, challenge_id null, created_at, read_at null)
```
Rules: unlink sets status `left`/`removed`, stops ingest, and **keeps** the teacher's historical copy for 30 days? -> Recommended: student's unlink asks "Also delete what I shared?" (default yes = purge `teacher_session` rows); teacher removal never deletes the student's own data. Account deletion cascades (`on delete cascade`).

## 4. API (extend `src/server/account/handler`, all behind session auth, ownership-checked)
Teacher: `POST /api/teacher` (become teacher), `POST /api/teacher/checkout` (Premium), `POST /api/teacher/billing-portal`, `GET /api/teacher/roster`, `POST /api/teacher/code/rotate`, `PATCH /api/teacher/links/:id` (approve, remove, group, nickname), `GET /api/teacher/students/:linkId/sessions?since=` (paged, same cursor idiom as sync), `GET /api/teacher/summary` (aggregates), CRUD `/api/teacher/challenges`, `POST /api/teacher/feedback`.
Student: `GET /api/student/teacher` (current link + teacher name), `POST /api/student/join {code}`, `POST /api/student/share {enabled, backfillDays}`, `POST /api/student/sessions` (batch forward, idempotent by session id), `DELETE /api/student/teacher {purge}`, `GET /api/student/challenges`, `GET /api/student/feedback`, `POST /api/student/feedback/:id/read`.
Rate limits on join (code brute force: 5/min/user, codes 8 chars from unambiguous alphabet, rotatable). `GET /api/me` gains `teacher: {enabled}` and `teacherLink: {teacherName,status,shareEnabled}|null`.

## 5. Student experience
Entry points: `/teacher/` page CTA "I'm a student", `/settings/` section "My teacher", `/history/` banner.
1. **Join:** enter code -> preview card ("Ms. Rivera, Lincoln High - wants to add you") -> consent screen listing exactly what is shared (WPM, accuracy, errors, duration, mode, key/finger stats; **not** custom-material text, themes, email) -> Join. Not signed in -> sign-in/up first, then return with code kept (`?code=` deep link works: `/teacher/?join=ABCD2345`).
2. **Linked state** card (settings + history): teacher name, status chip (Pending / Active), toggle **Share my progress**, button **Send my history so far**, link **Leave teacher**, **Switch teacher** (enter new code; warns it replaces current).
3. **Share on click:** result screen and `/history/` show "Share with Ms. Rivera" key button when sharing is off; once on, a small "Shared with teacher" chip on each session. Offline-safe queue like `learnSync.ts`.
4. **Challenges:** "Teacher challenges" list (due date, target, status chip with text label: To do / Done / Overdue), Start opens the normal typing UI with the curated text locked; completion forwarded automatically if linked (challenges always report, even if general sharing is off, and the student is told so before starting).
5. **Feedback inbox:** badge on navbar when unread; thread per teacher, student can reply once-line (keeps it light; no free chat).
6. Leave flow: dialog "Stop sharing? [x] Delete what I already shared" -> confirm. Result: back to free-standing account, nothing else changes.

## 6. Teacher experience
Routes (all `noindex` except marketing `/teacher/`): `/teacher/` (marketing + enter), `/teacher/dashboard/`, `/teacher/student/?id=`, `/teacher/challenges/`, `/teacher/settings/`. Static pages + React islands (`client:load`), data fetched after mount.
1. **Onboarding:** sign in -> "Set up classroom" (name, school optional) -> big join code + share link + copy/print poster/QR, auto-accept toggle.
2. **Dashboard:** summary cards (`MetricCard`: active this week, class avg WPM, avg accuracy, challenges due), pending requests banner, roster table (name, group, last practice, 7-day sessions, best/avg WPM, accuracy, trend arrow + text, status chip: Active today / Inactive 7d+ / No data (share off)). Sort/filter by group/status; bulk select -> assign challenge / send feedback. Class chart: avg WPM over time, practice-minutes leaderboard (opt-in toggle, off by default to avoid shaming).
3. **Student detail:** header (nickname, group, link status), tabs **Overview** (reuse `LifetimeStats`, `StreakInsights`, `ResultOverview`), **Analytics** (reuse `HistoryFilters`, `FilteredStats`, `HistoryAdvancedStats`, `KeyAnalyticsSection`, `HandsChart`, `PerformanceHistoryTable`), **Challenges**, **Feedback** (thread + composer with quick templates and optional attach-to-session). Reuse requires making those components accept a `sessions` prop instead of reading the history store (refactor step, English `/history/` stays byte-identical).
4. **Challenges builder:** title, instructions, content source (paste text / pick word list + count / quote / existing lesson), goal (min WPM, min accuracy, min duration/repeats), due date, audience (all / pick students / group), preview as student, Publish. Challenge detail page shows completion matrix (student x status/best WPM) + "nudge" (sends feedback).
5. **Feedback:** per-student or bulk; 1000 char limit; students see author + time; unread tracked; no email in v1 (in-app badge); optional email digest v2.
6. **Roster actions:** approve/decline, remove, rename, rotate code (old code stops working immediately), export CSV (name, sessions, avg/best WPM, accuracy, last active).

## 7. `/teacher/` marketing page layout (marketing layout, 960px, `BaseLayout` + schema)
Hero (H1 "Typing Class Management for Teachers - Free Classroom Typing Tracker", two CTAs: **Create a classroom** / **I have a join code**) -> stats row -> **Benefits** cards (see your whole class progress, per-student analytics, assign challenges, send feedback, students keep their account, privacy-first) -> **How it works** 3 steps (create, share code, track) with mini diagram -> **For students** block (what is shared, how to leave) -> Teacher Free / Premium / School table -> **Privacy** section -> FAQ (`FaqSection`, schema matches) -> final CTA. Schema nodes: Organization, WebSite, WebPage, WebApplication, FAQPage (app-page set). Title <=65 chars incl. "NinjaType", description 100-170, canonical `https://www.ninjatype.com/teacher/`, added to sitemap and `check-seo`, navbar link "For teachers", `llms.ts` entry. Logged-in teachers get the CTA swapped to "Open dashboard".

## 8. UI kit use
`KeyButton`/`KeyLink`, HeroUI `Card`, `Chip` (success = practised today/done, warning = inactive/overdue, accent = pending), `Modal` for join/leave, `ToggleButtonGroup` for tabs/filters, `Hint` for icon buttons, `InfoTip` "what teachers see". Tables collapse to stacked cards at 390px. New CSS `src/styles/teacher.css` with `tch-` prefix. Theme-only colours.

## 9. Privacy and safety
- Explicit consent text at join; share toggle always visible; leaving purges on request.
- Teacher sees only fields in `TypingSession` + advanced stats; never email (shows nickname/display name the student chose) unless the student set a public name.
- Audit: `ended_by`, timestamps; teacher cannot re-add a student who left without a new request + approval.
- Feedback profanity/length limits, report button (-> moderation flag) in v1.1.
- Consent-gated analytics rules (AGENTS.md section 3.6) still apply on locale pages; this feature is English-only first (strings via props so locales can follow).
- Needs privacy-policy + terms updates before launch.

## 10. Phases
1. **Schema + link core + teacher tier entitlement (limit of 3)** (migration, join/approve/leave APIs, one-instructor index, tests): 3-4d.
2. **Student UX** (join modal, settings card, share toggle, forwarding queue, backfill): 3d.
3. **History components refactor** to accept `sessions` prop (+ tests proving `/history/` unchanged): 2d.
4. **Teacher dashboard + student detail**: 4-5d.
5. **Challenges** (builder, student runner reusing custom-material run, completion derivation): 4-5d.
6. **Feedback** (teacher composer, student inbox, badges): 2-3d.
7. **Billing (Dodo Premium checkout, lapse/pause logic, school contact form)**: 3d.
8. **Marketing `/teacher/` page, SEO, README, version bump, CSP/`_headers` if needed**: 2d.
Total ~3.5 weeks. Each phase ships behind `teacher` flag on `/api/me`.

## 11. Testing
Unit: link state machine (join/approve/switch/leave), one-active-teacher constraint, ingest idempotency, challenge completion derivation, CSV export, purge. API ownership tests (teacher A cannot read teacher B's students; student cannot read other threads). UI: 390px + 1280px screenshots of idle/pending/active/empty/error states. `bun test src`, `bun run check`, `bun run build`, `bun run check:seo`.

## 12. Open questions
- Is a 500-student fair-use cap on Premium OK?
- Under-13 policy and regional (EU/UK) legal review owner?
- Need email notifications in v1?

## 13. Implementation checklist
- [x] `/teacher/` marketing page (`src/pages/teacher/index.astro`, `src/components/teacher/marketing/*`, `src/styles/teacher-marketing.css`), app-page schema set, FAQ in initial HTML.
- [x] SEO: sitemap excludes `/classroom/`, `/classroom/challenge/`, `/teacher/dashboard|student|challenges|settings/` (keeps `/teacher/`); `scripts/check-seo.mjs` asserts `/teacher/` and the exclusions.
- [x] Navbar: "For teachers" link and `ClassroomNavLink` island in `Header.astro` (English only).
- [x] `llms.ts` entry, README section, `plan/pro-monetization.md` Teacher tier note.
- [x] `wrangler.jsonc`: `DODO_PRODUCT_TEACHER_MONTHLY` / `_YEARLY` placeholders in every env block (replace with real Dodo ids).
- [x] Terms and privacy policy teacher sections (needs legal review for COPPA/GDPR-K before launch).
- [ ] Schema + link core, student UX, history component refactor, dashboard, challenges, feedback, billing (other workers).
- [ ] Replace Dodo placeholder product ids; legal review; version bump (`bun run version:minor`) at release.
