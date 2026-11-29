-- Billing state is separate from editorial review/publication state.
alter table ad_order add column provider_subscription_id text;
alter table ad_order add column billing_status text;
alter table ad_order add column billing_period_end integer;
alter table ad_order add column billing_event_at integer;
alter table ad_order add column cancel_at_period_end integer not null default 0;
create unique index ad_order_subscription on ad_order(provider_subscription_id) where provider_subscription_id is not null;
