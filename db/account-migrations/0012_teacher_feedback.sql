-- Teacher <-> student feedback messages, scoped to a teacher_link. author: teacher | student. read_at is set by the recipient.
create table if not exists "feedback" ("id" text not null primary key, "link_id" text not null, "author" text not null, "body" text not null, "session_id" text, "challenge_id" text, "created_at" integer not null, "read_at" integer);
create index if not exists "feedback_link_idx" on "feedback" ("link_id", "created_at");
