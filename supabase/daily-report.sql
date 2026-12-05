-- SnowGo: keep one copy of the paid daily report per day, so the OpenAI lookup
-- runs at most once a day (deploys and CDN cache drops no longer trigger it).
-- Run once in the Supabase SQL Editor. Safe to run again.
begin;
create table if not exists public.sg_daily_report(day date primary key,data jsonb not null,created_at timestamptz not null default now());
alter table public.sg_daily_report enable row level security;
drop policy if exists sg_daily_report_read on public.sg_daily_report;
create policy sg_daily_report_read on public.sg_daily_report for select to anon,authenticated using (true);
revoke insert,update,delete on public.sg_daily_report from anon,authenticated;
grant select on public.sg_daily_report to anon,authenticated;
-- Write-once per day, only for today or yesterday (New York time), size-limited.
create or replace function public.sg_save_daily_report(p_day date,p_data jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/New_York')::date; begin
 if p_day is null or p_day<today-1 or p_day>today or p_data is null or jsonb_typeof(p_data)<>'object' or pg_column_size(p_data)>300000 then return false; end if;
 delete from public.sg_daily_report where day<today-30;
 insert into public.sg_daily_report(day,data) values(p_day,p_data) on conflict(day) do nothing;
 return found;
end $$;
revoke all on function public.sg_save_daily_report(date,jsonb) from public;
grant execute on function public.sg_save_daily_report(date,jsonb) to anon,authenticated;
commit;
