-- A downgrade keeps Pro-backed rows while allowing ongoing, capped Free uploads.
alter table synced_session add column pro_archive integer not null default 0;
-- The index is created last and marks the backfill complete on retries.
update synced_session set pro_archive = 1
where not exists (select 1 from sqlite_master where type = 'index' and name = 'synced_session_archive_cap')
and user_id in (
    select user_id from entitlement
    union
    select user_id from synced_session group by user_id having count(*) > 1000
);
create index if not exists synced_session_archive_cap on synced_session(user_id, pro_archive, ts desc, id desc);
