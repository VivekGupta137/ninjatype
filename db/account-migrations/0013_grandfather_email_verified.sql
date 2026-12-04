-- Email verification starts with this release. Accounts created before it never got a confirmation link,
-- so mark them confirmed to avoid locking out existing (including paying) users.
-- scripts/apply-account-migrations.mjs re-runs every file, so the cutoff keeps this from confirming later sign-ups.
-- createdAt is stored as ISO-8601 text, so string comparison orders correctly.
update "user" set "emailVerified" = 1 where "emailVerified" = 0 and "createdAt" < '2026-12-04T03:03:27.000Z';
