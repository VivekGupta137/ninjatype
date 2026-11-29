# ROLE backend-billing + feedback
OWN: src/server/account/teacherBilling.ts, src/server/account/teacherFeedback.ts (+ new *.test.ts and helpers prefixed teacherBilling*/teacherFeedback*), db/account-migrations/0010_teacher_billing.sql and 0012_teacher_feedback.sql. You MAY edit src/server/account/env.ts (only add optional TEACHER_GRANT_EMAILS and TEACHER_SCHOOL_EMAILS comma lists) and src/server/account/dodo.ts (only to export helpers).
BILLING
- teacherPlan(): free limit 3; premium via teacher_subscription period_end>now or TEACHER_GRANT_EMAILS => limit TEACHER_LIMITS.premiumStudents; school = row plan 'school' or TEACHER_SCHOOL_EMAILS => limit 5000; returns TeacherBilling.
- POST /api/teacher/checkout {plan monthly|yearly}: Dodo checkout via existing dodo() helper, product ids env.DODO_PRODUCT_TEACHER_MONTHLY/_YEARLY, metadata {user_id, kind:'teacher', plan}, NO trial, return_url `${origin}/teacher/settings/`, 503 friendly when not configured, 409 if already premium, 400 unknown plan, 403 code not_teacher without teacher_profile.
- POST /api/teacher/billing/portal (customer portal, return /teacher/settings/); POST /api/teacher/billing/confirm {subscriptionId} (pull from Dodo, apply only when metadata.user_id===user and kind==='teacher').
- applyTeacherSubscriptionEvent(client, webhookId, event): null unless event.data.metadata.kind==='teacher'. Mirror applyDodoEvent (dodo.ts) idempotency/out-of-order using billing_event for dedupe and teacher_subscription for state; period_end semantics same as Pro (cancelled keeps access to period end, failed/expired/on_hold revoke now; store cancel_at_period_end). Migration 0010 has a `source` column ('dodo'|'grant').
FEEDBACK
- Teacher GET /api/teacher/students/:id/feedback (marks student messages read); POST /api/teacher/feedback bulk linkIds (each an owned link in status active; paused => 403 code paused; body trimmed 1..feedbackMax; per-teacher rate limit 60/hour); student GET /api/student/feedback (+unread count of teacher messages), POST reply (active link only, <=1000 chars, 20/day), POST /api/student/feedback/read.
- Ownership checks against teacher_link (teacher_id / student_id). Strip control chars; plain text only.
- Exports unreadForStudent, unreadFromStudents, purgeFeedback.
ORDERING: the dispatcher tries billing, challenges, feedback, then core; route only your exact paths and return null otherwise (core owns /api/teacher/students/:id/sessions etc.).
Tests: webhook idempotency/out-of-order, grant, lapse, ownership, rate limits.
