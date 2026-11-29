-- Apply atomically. Preserve existing orders and billing references while giving each order its own identity.
alter table ad_order rename to ad_order_legacy;
create table ad_order (
    order_id text primary key not null,
    user_id text not null references "user" (id) on delete cascade,
    kind text not null check (kind in ('sponsorship', 'review')),
    brand text not null, logo_url text not null, website_url text not null, landing_url text not null,
    description text not null, contact_email text not null, term text, price_usd integer not null,
    deal integer not null default 0, status text not null default 'pending_payment', review_note text,
    payment_id text, checkout_token text, checkout_url text, paid_at integer, submitted_at integer,
    created_at integer not null, updated_at integer not null,
    provider_subscription_id text, billing_status text, billing_period_end integer, billing_event_at integer,
    cancel_at_period_end integer not null default 0
);
insert into ad_order select lower(hex(randomblob(16))), * from ad_order_legacy;
drop table ad_order_legacy;
create index ad_order_owner on ad_order(user_id, created_at);
create unique index ad_order_sponsorship on ad_order(user_id) where kind = 'sponsorship';
create unique index ad_order_unpaid_review on ad_order(user_id) where kind = 'review' and status = 'pending_payment';
create unique index ad_order_subscription on ad_order(provider_subscription_id) where provider_subscription_id is not null;
