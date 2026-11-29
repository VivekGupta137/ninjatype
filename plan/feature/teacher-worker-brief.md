# Worker brief (teacher feature) — read before starting

You are one of 8 parallel workers building the teacher/classroom feature, each in your own git worktree. Merge is done by the lead; file ownership below prevents conflicts.

Read first: `AGENTS.md` (styling, UI kit, a11y, SEO), `plan/feature/teacher.md` (signed-off plan), `src/lib/teacher/types.ts` (THE CONTRACT: types + every endpoint; do not edit it — report gaps in your final message), `src/lib/teacher/api.ts` (typed client; do not edit), `src/server/account/teacher*.ts` (stubs split by owner; `teacherRoutes.ts` defines TeacherCtx/TeacherRoute; `handler.ts` already wires everything), stub components in `src/components/classroom/` and `src/components/teacher/`, page shells `src/pages/classroom.astro` and `src/pages/teacher/*.astro`.

Rules
- Edit ONLY files you own (in your task) plus new files with your own names. Never touch handler.ts, types.ts, api.ts, Header/Footer, astro.config.mjs, other workers' files. Keep the default export names/props of the stub components you own.
- CSS: your own file `src/styles/<prefix>.css` with your own class prefix; theme variables only (no hex); logical properties; `prefers-reduced-motion`; 390px first-class; no horizontal scroll.
- UI must reuse the shared kit shown at `/components/` (`src/components/ui/ComponentsShowcase.tsx`): KeyButton/KeyLink/TextLink, HeroUI Card/Chip/Modal/Switch/TextField/ToggleButtonGroup (key-group/key-btn), Hint/InfoTip, MetricCard (`components/analytics/ResultOverview.tsx`), FaqList. Chip color semantics per AGENTS.md 1.3; status never color-only. Icon-only controls need aria-label. Import `@/styles/ui.css`. Read localStorage/account state only after mount.
- Backend: Turso/libsql (`@libsql/client`), parameterized SQL only, ownership checks on every query, return `{error, code}` per `ApiErrorBody`, tolerate trailing slash, JSON-body validation like `sync.ts`. Migrations are numbered files in `db/account-migrations/` (idempotent `create table if not exists`); use ONLY your assigned number. Tests follow `src/server/account/account.test.ts` style (look at how it fakes the DB / uses an in-memory libsql client).
- Write unit tests for logic. Before finishing: `npx tsc --noEmit -p .` and `bun test src` pass; commit in your worktree with a clear message. No stray scripts left behind.
- Final message: files created/changed, what you verified, contract gaps/assumptions (brief).

Table names (shared across backend workers; FK-style references by text ids, no cross-migration dependency):
teacher_profile(user_id pk, display_name, school, join_code unique, auto_accept, code_rotated_at, created_at)
teacher_link(id pk, teacher_id, student_id, status, group_label, nickname, share_enabled, share_since, requested_at, accepted_at, ended_at, ended_by) + partial unique index on student_id where status in ('pending','active','paused')
teacher_session(link_id, session_id, ts, data, server_at, pk(link_id, session_id)) [+ optional challenge_id column]
teacher_subscription(user_id pk, provider_customer_id, provider_subscription_id unique, plan, status, period_end, cancel_at_period_end, event_at, updated_at)
challenge(id, teacher_id, title, instructions, kind, payload, target_wpm, target_accuracy, due_at, audience, status, created_at, updated_at), challenge_target(challenge_id, link_id), challenge_result(challenge_id, link_id, session_id, wpm, accuracy, ts, pk(challenge_id, link_id, session_id))
feedback(id, link_id, author, body, session_id, challenge_id, created_at, read_at)
