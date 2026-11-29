-- Teacher Premium. One row per teacher; premium while period_end is in the future.
-- source: dodo (subscription webhooks) | grant. plan: monthly | yearly | school. event_at orders webhook events.
create table if not exists "teacher_subscription" ("user_id" text not null primary key, "provider_customer_id" text, "provider_subscription_id" text unique, "plan" text not null default 'monthly', "status" text not null, "source" text not null default 'dodo', "period_end" integer, "cancel_at_period_end" integer not null default 0, "event_at" integer not null default 0, "updated_at" integer not null);
create table if not exists "billing_event" ("id" text not null primary key, "type" text not null, "received_at" integer not null);
