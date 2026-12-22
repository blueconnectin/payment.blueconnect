-- Candidate schema, not applied to production.
create table public.portal_records (
 collection text not null check (collection in ('Akun','Master','Tarif','Bukti','Invoice')),
 record_key text not null check (length(record_key)>0),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 primary key(collection,record_key)
);
alter table public.portal_records enable row level security;
revoke all on public.portal_records from public,anon,authenticated;
grant select,insert,update on public.portal_records to service_role;
-- Server-side authorization stays in Portal.gs. Never place server keys in browser code.
