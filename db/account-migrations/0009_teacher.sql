-- Teacher / classroom core: profiles, student links, shared sessions, join-attempt rate limiting.
create table if not exists "teacher_profile" ("user_id" text not null primary key references "user" ("id") on delete cascade, "display_name" text not null, "school" text, "join_code" text not null unique, "auto_accept" integer not null default 0, "code_rotated_at" integer not null, "created_at" integer not null);
-- status: pending | active | paused | removed | left. One live link per student.
create table if not exists "teacher_link" ("id" text not null primary key, "teacher_id" text not null, "student_id" text not null, "status" text not null, "group_label" text, "nickname" text, "share_enabled" integer not null default 0, "share_since" integer, "requested_at" integer not null, "accepted_at" integer, "ended_at" integer, "ended_by" text);
create index if not exists "teacher_link_teacher" on "teacher_link" ("teacher_id", "status");
create unique index if not exists "teacher_link_one_live_per_student" on "teacher_link" ("student_id") where "status" in ('pending', 'active', 'paused');
-- server_at is a per-row paging cursor (ms * 1000 + index), like synced_session.
create table if not exists "teacher_session" ("link_id" text not null, "session_id" text not null, "ts" integer not null, "data" text not null, "server_at" integer not null, "challenge_id" text, primary key ("link_id", "session_id"));
create index if not exists "teacher_session_cursor" on "teacher_session" ("link_id", "server_at");
create table if not exists "teacher_join_attempt" ("user_id" text not null, "at" integer not null);
create index if not exists "teacher_join_attempt_user" on "teacher_join_attempt" ("user_id", "at");
