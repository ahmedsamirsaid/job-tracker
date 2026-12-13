-- Run once in a new project after replacing the two sample user IDs.
create table public.tracker (
 id integer primary key check(id=1),
 revision bigint not null default 0,
 data jsonb not null
);
alter table public.tracker enable row level security;
revoke all on public.tracker from anon, authenticated;
grant select, update(revision,data) on public.tracker to authenticated;
insert into public.tracker values (1,0,'{"names":["Me","Teammate"],"jobs":[],"resumes":[]}');
create policy teammates on public.tracker for all to authenticated
using ((select auth.uid()) in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'));
