-- SnowGo hard rule: the paid OpenAI lookup runs at most 2 times per week
-- (Monday–Sunday, New York time) and at most once per day. The server must get
-- a "yes" from sg_claim_report_run() before every paid lookup; if this table or
-- function is missing or unreachable, the server does not look up at all.
-- Run once in the Supabase SQL Editor. Safe to run again.
begin;
create table if not exists public.sg_report_runs(day date primary key,week date not null,created_at timestamptz not null default now());
alter table public.sg_report_runs enable row level security;
revoke all on public.sg_report_runs from anon,authenticated;
-- Count lookups that already happened (saved reports) so this week's total is right.
insert into public.sg_report_runs(day,week) select day,date_trunc('week',day)::date from public.sg_daily_report on conflict(day) do nothing;
create or replace function public.sg_claim_report_run() returns boolean language plpgsql security definer set search_path='' as $$
declare today date:=((now() at time zone 'America/New_York')-interval '7 hours 40 minutes')::date; wk date:=date_trunc('week',today)::date; begin
 perform pg_advisory_xact_lock(hashtext('sg_report_runs'));
 if exists(select 1 from public.sg_report_runs where day=today) then return false; end if;
 if (select count(*) from public.sg_report_runs where week=wk)>=2 then return false; end if;
 insert into public.sg_report_runs(day,week) values(today,wk);
 delete from public.sg_report_runs where day<today-90;
 return true;
end $$;
revoke all on function public.sg_claim_report_run() from public;
grant execute on function public.sg_claim_report_run() to anon,authenticated;
commit;
