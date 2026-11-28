-- Lesson sync (a Pro feature; gated in the API): one merged document per user holding finger-lesson progress and the attempt log.
create table if not exists "synced_learn" ("user_id" text not null primary key references "user" ("id") on delete cascade, "data" text not null, "updated_at" integer not null);
