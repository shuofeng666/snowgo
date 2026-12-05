-- SnowGo: let a check-in photo be shown to buddies, per check-in (off by default).
-- Run once in the Supabase SQL Editor. Safe to run again.
begin;
alter table public.sg_visits add column if not exists share_photo boolean not null default false;
drop function if exists public.sg_friends_visits();
create function public.sg_friends_visits() returns table(user_id uuid,resort_id text,day date,photo text) language sql stable security definer set search_path='' as $$
 select v.user_id,v.resort_id,v.day,case when v.share_photo then v.photo end from public.sg_visits v join public.sg_profiles p on p.user_id=v.user_id
 where p.share_visits and exists(select 1 from public.sg_friends f where f.accepted and ((f.sender=auth.uid() and f.receiver=v.user_id) or (f.receiver=auth.uid() and f.sender=v.user_id)));
$$;
create or replace function public.sg_set_photo_share(resort text,visit_day date,share boolean) returns void language sql security definer set search_path='' as $$
 update public.sg_visits set share_photo=coalesce(share,false) where user_id=auth.uid() and resort_id=resort and day=visit_day;
$$;
revoke all on function public.sg_friends_visits(),public.sg_set_photo_share(text,date,boolean) from public,anon,authenticated;
grant execute on function public.sg_friends_visits(),public.sg_set_photo_share(text,date,boolean) to authenticated;
commit;
