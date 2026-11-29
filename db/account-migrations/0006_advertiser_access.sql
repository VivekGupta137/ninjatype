-- Advertiser access is an explicit opt-in, independent of orders and Pro.
create table if not exists advertiser_access (
    user_id text primary key not null references "user" (id) on delete cascade,
    accepted_at integer not null
);
