-- Teacher challenges: assignments a teacher gives to linked students, and the per-student results derived from sessions.
-- Ids reference teacher_profile / teacher_link by text id (no cross-migration FK).
create table if not exists "challenge" ("id" text not null primary key, "teacher_id" text not null, "title" text not null, "instructions" text not null default '', "kind" text not null, "payload" text not null, "target_wpm" integer, "target_accuracy" integer, "due_at" integer, "audience" text not null default 'all', "status" text not null default 'active', "created_at" integer not null, "updated_at" integer not null);
create index if not exists "challenge_teacher" on "challenge" ("teacher_id", "status");
create table if not exists "challenge_target" ("challenge_id" text not null, "link_id" text not null, primary key ("challenge_id", "link_id"));
create index if not exists "challenge_target_link" on "challenge_target" ("link_id");
create table if not exists "challenge_result" ("challenge_id" text not null, "link_id" text not null, "session_id" text not null, "wpm" real not null, "accuracy" real not null, "ts" integer not null, primary key ("challenge_id", "link_id", "session_id"));
create index if not exists "challenge_result_link" on "challenge_result" ("link_id");
