-- Run once in the SQL Editor of the Supabase project (the Go Fish project works: every SnowGo object is prefixed sg_,
-- so nothing collides with Go Fish tables). Safe to run again.
-- Never use the service_role key in the browser. All precise location access is through RPCs.
begin;
create table if not exists public.sg_resorts(id text primary key, lat double precision not null, lon double precision not null, pass boolean not null);
insert into public.sg_resorts values
('belleayre',42.141,-74.502,true),
('gore',43.673,-74.006,true),
('whiteface',44.353,-73.86,true),
('oak',43.516,-74.352,true),
('holimont',42.277,-78.689,true),
('butternut',42.185,-73.321,true),
('blue-hills',42.216,-71.119,true),
('southington',41.582,-72.924,true),
('mountain-creek',41.19,-74.504,true),
('big-snow',40.808,-74.069,true),
('pleasant',44.059,-70.816,true),
('martock',44.938,-64.179,true),
('monarch',38.513,-106.332,true),
('snow-king',43.473,-110.761,true),
('jiminy',42.555,-73.292,false),
('maple',42.815,-74.021,false),
('willard',43.022,-73.514,false),
('bousquet',42.42,-73.27,false),
('catamount',42.17,-73.477,false),
('west',43.286,-73.724,false),
('hunter',42.204,-74.225,false),
('windham',42.299,-74.258,false),
('plattekill',42.289,-74.654,false),
('royal',43.124,-74.514,false),
('berkshire',42.621,-72.877,false),
('otis',42.198,-73.092,false),
('mount-snow',42.96,-72.92,false),
('stratton',43.114,-72.908,false),
('bromley',43.213,-72.934,false),
('magic',43.201,-72.771,false),
('okemo',43.404,-72.717,false),
('killington',43.626,-72.797,false),
('pico',43.662,-72.842,false),
('sundown',41.884,-72.947,false),
('mohawk',41.841,-73.316,false),
('wachusett',42.503,-71.887,false),
('holiday',41.634,-74.62,false),
('mccauley',43.698,-74.981,false),
('snow-ridge',43.639,-75.419,false),
('sugarbush',44.136,-72.894,false),
('sunapee',43.33,-72.08,false),
('greek',42.509,-76.145,false),
('middlebury',43.939,-72.958,false),
('thunder',41.509,-73.591,false)
on conflict(id) do update set lat=excluded.lat,lon=excluded.lon,pass=excluded.pass;
create table if not exists public.sg_profiles(
 user_id uuid primary key references auth.users on delete cascade, name text not null default 'Snowboarder' check(char_length(name) between 1 and 40),
 code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)));
-- Avatar is "emoji|#rrggbb"; share_visits lets accepted friends see which resorts/days you skied (no notes or tickets; a photo only when that check-in has share_photo on).
alter table public.sg_profiles add column if not exists avatar text check(avatar is null or char_length(avatar)<=24);
alter table public.sg_profiles add column if not exists share_visits boolean not null default true;
create table if not exists public.sg_friends(
 sender uuid not null references public.sg_profiles on delete cascade, receiver uuid not null references public.sg_profiles on delete cascade, accepted boolean not null default false, created_at timestamptz not null default now(),
 primary key(sender,receiver), check(sender<>receiver));
create unique index if not exists sg_friends_pair on public.sg_friends(least(sender,receiver),greatest(sender,receiver));
create table if not exists public.sg_visits(
 user_id uuid not null references auth.users on delete cascade, resort_id text not null references public.sg_resorts, day date not null,
 ticket text not null check(ticket in ('free','discount','paid','other')), note text not null default '' check(char_length(note)<=500),
 primary key(user_id,resort_id,day));
create table if not exists public.sg_posts(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.sg_profiles on delete cascade, resort_id text not null references public.sg_resorts,
 caption text not null default '' check(char_length(caption)<=500), photo text not null check(photo like 'data:image/jpeg;base64,%' and char_length(photo)<=420000),
 created_at timestamptz not null default now());
create table if not exists public.sg_live(
 user_id uuid primary key references public.sg_profiles on delete cascade, resort_id text not null references public.sg_resorts,
 lat double precision not null, lon double precision not null, accuracy double precision not null, updated_at timestamptz not null, expires_at timestamptz not null);
alter table public.sg_resorts enable row level security;
alter table public.sg_profiles enable row level security;
alter table public.sg_friends enable row level security;
-- Optional check-in photo (small JPEG data URL) so photos follow the account.
alter table public.sg_visits add column if not exists photo text check(photo is null or (char_length(photo)<=140000 and photo like 'data:image/jpeg;base64,%'));
alter table public.sg_visits add column if not exists share_photo boolean not null default false;
alter table public.sg_visits enable row level security;
alter table public.sg_posts enable row level security;
alter table public.sg_live enable row level security;
revoke all on public.sg_resorts,public.sg_profiles,public.sg_friends,public.sg_visits,public.sg_posts,public.sg_live from anon,authenticated;
grant select,insert,delete on public.sg_visits to authenticated;
grant select,insert,delete on public.sg_posts to authenticated;
drop policy if exists sg_own_visits on public.sg_visits;
create policy sg_own_visits on public.sg_visits for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
-- Friendship is mutual only after acceptance.
create or replace function public.sg_is_friend(other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.sg_friends f where f.accepted and ((f.sender=auth.uid() and f.receiver=other) or (f.receiver=auth.uid() and f.sender=other)));
$$;
drop policy if exists sg_read_posts on public.sg_posts;
create policy sg_read_posts on public.sg_posts for select to authenticated using(user_id=auth.uid() or public.sg_is_friend(user_id));
drop policy if exists sg_insert_posts on public.sg_posts;
create policy sg_insert_posts on public.sg_posts for insert to authenticated with check(user_id=auth.uid());
drop policy if exists sg_delete_posts on public.sg_posts;
create policy sg_delete_posts on public.sg_posts for delete to authenticated using(user_id=auth.uid());
create or replace function public.sg_me(display_name text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me public.sg_profiles%rowtype; begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 insert into public.sg_profiles(user_id,name) values(auth.uid(),coalesce(nullif(btrim(display_name),''),'Snowboarder')) on conflict(user_id) do nothing;
 if nullif(btrim(display_name),'') is not null then update public.sg_profiles set name=btrim(display_name) where user_id=auth.uid(); end if;
 select * into me from public.sg_profiles where user_id=auth.uid();
 return jsonb_build_object('user_id',me.user_id,'name',me.name,'code',me.code,'avatar',me.avatar,'share_visits',me.share_visits);
end $$;
create or replace function public.sg_request(invite text) returns void language plpgsql security definer set search_path='' as $$
declare other uuid; begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select user_id into other from public.sg_profiles where code=upper(btrim(invite));
 if other is null or other=auth.uid() then raise exception 'Invalid invite code'; end if;
 -- Like Go Fish: a shared invite code is the owner's consent, so the friendship is accepted at once.
 insert into public.sg_friends(sender,receiver,accepted) values(auth.uid(),other,true) on conflict do nothing;
 update public.sg_friends set accepted=true where (sender=auth.uid() and receiver=other) or (sender=other and receiver=auth.uid());
end $$;
create or replace function public.sg_friend_action(other uuid,decision text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 if decision='accept' then update public.sg_friends set accepted=true where sender=other and receiver=auth.uid();
 elsif decision='remove' then delete from public.sg_friends where (sender=auth.uid() and receiver=other) or (sender=other and receiver=auth.uid());
 else raise exception 'Invalid action'; end if;
end $$;
drop function if exists public.sg_friends_list();
create function public.sg_friends_list() returns table(user_id uuid,name text,accepted boolean,incoming boolean,avatar text,since timestamptz) language sql stable security definer set search_path='' as $$
 select p.user_id,p.name,f.accepted,f.receiver=auth.uid(),p.avatar,f.created_at from public.sg_friends f join public.sg_profiles p on p.user_id=case when f.sender=auth.uid() then f.receiver else f.sender end where auth.uid() in(f.sender,f.receiver);
$$;
-- Accepted friends' check-ins (resort + day only), for friends who keep sharing on.
drop function if exists public.sg_friends_visits();
create function public.sg_friends_visits() returns table(user_id uuid,resort_id text,day date,photo text) language sql stable security definer set search_path='' as $$
 select v.user_id,v.resort_id,v.day,case when v.share_photo then v.photo end from public.sg_visits v join public.sg_profiles p on p.user_id=v.user_id
 where p.share_visits and exists(select 1 from public.sg_friends f where f.accepted and ((f.sender=auth.uid() and f.receiver=v.user_id) or (f.receiver=auth.uid() and f.sender=v.user_id)));
$$;
create or replace function public.sg_set_photo_share(resort text,visit_day date,share boolean) returns void language sql security definer set search_path='' as $$
 update public.sg_visits set share_photo=coalesce(share,false) where user_id=auth.uid() and resort_id=resort and day=visit_day;
$$;
create or replace function public.sg_set_profile(new_avatar text default null,new_share boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 if new_avatar is not null and new_avatar !~ '^[^|]{1,8}[|]#[0-9a-fA-F]{6}$' then raise exception 'Invalid avatar'; end if;
 perform public.sg_me(null);
 update public.sg_profiles set avatar=coalesce(new_avatar,avatar),share_visits=coalesce(new_share,share_visits) where user_id=auth.uid();
 return public.sg_me(null);
end $$;
-- Server-side proximity and accuracy check, using approximate catalog center (5 km).
-- No location history: one current row per user. Old rows are invisible, with cleanup on writes.
create or replace function public.sg_share(resort text, latitude double precision, longitude double precision, accuracy_m double precision, starting boolean) returns void language plpgsql security definer set search_path='' as $$
declare center public.sg_resorts%rowtype; deadline timestamptz; begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select * into center from public.sg_resorts where id=resort;
 if not found or latitude is null or longitude is null or accuracy_m is null or latitude not between -90 and 90 or longitude not between -180 and 180 or accuracy_m not between 0 and 200 or sqrt(power((latitude-center.lat)*111.2,2)+power((longitude-center.lon)*111.2*cos(radians(center.lat)),2))>5 then raise exception 'Outside resort area or inaccurate GPS'; end if;
 delete from public.sg_live where expires_at<=now() or updated_at<now()-interval '10 minutes';
 if starting then deadline=now()+interval '2 hours';
 else select expires_at into deadline from public.sg_live where user_id=auth.uid() and resort_id=resort and expires_at>now() and updated_at>now()-interval '2 minutes'; if deadline is null then raise exception 'Sharing expired; start again'; end if; end if;
 insert into public.sg_live values(auth.uid(),resort,latitude,longitude,accuracy_m,now(),deadline)
 on conflict(user_id) do update set resort_id=excluded.resort_id,lat=excluded.lat,lon=excluded.lon,accuracy=excluded.accuracy,updated_at=excluded.updated_at,expires_at=excluded.expires_at;
end $$;
create or replace function public.sg_stop_share() returns void language sql security definer set search_path='' as $$delete from public.sg_live where user_id=auth.uid();$$;
create or replace function public.sg_nearby_friends() returns table(user_id uuid,name text,lat double precision,lon double precision,accuracy double precision,updated_at timestamptz) language sql stable security definer set search_path='' as $$
 select l.user_id,p.name,l.lat,l.lon,l.accuracy,l.updated_at from public.sg_live own join public.sg_live l on l.resort_id=own.resort_id and l.user_id<>own.user_id join public.sg_profiles p on p.user_id=l.user_id
 where own.user_id=auth.uid() and own.expires_at>now() and own.updated_at>now()-interval '2 minutes' and l.expires_at>now() and l.updated_at>now()-interval '2 minutes' and public.sg_is_friend(l.user_id);
$$;
-- Free redemptions are private self-reported logs, not actual pass-provider records.
create or replace function public.sg_visit_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare n int; begin
 if new.ticket in ('free','discount') then
  if not exists(select 1 from public.sg_resorts where id=new.resort_id and pass) or new.day<'2026-07-01' or new.day>='2027-07-01' then raise exception 'Not a current season pass partner'; end if;
 end if;
 if new.ticket='free' then
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text||new.resort_id,0));
  select count(*) into n from public.sg_visits where user_id=new.user_id and resort_id=new.resort_id and ticket='free' and day>='2026-07-01' and day<'2027-07-01';
  if n>=2 then raise exception 'Two free visits already recorded'; end if;
 end if; return new;
end $$;
drop trigger if exists sg_visit_guard on public.sg_visits;
create trigger sg_visit_guard before insert on public.sg_visits for each row execute function public.sg_visit_guard();
revoke all on function public.sg_set_photo_share(text,date,boolean),public.sg_friends_visits(),public.sg_set_profile(text,boolean),public.sg_is_friend(uuid),public.sg_me(text),public.sg_request(text),public.sg_friend_action(uuid,text),public.sg_friends_list(),public.sg_share(text,double precision,double precision,double precision,boolean),public.sg_stop_share(),public.sg_nearby_friends(),public.sg_visit_guard() from public,anon,authenticated;
grant execute on function public.sg_set_photo_share(text,date,boolean),public.sg_friends_visits(),public.sg_set_profile(text,boolean),public.sg_is_friend(uuid),public.sg_me(text),public.sg_request(text),public.sg_friend_action(uuid,text),public.sg_friends_list(),public.sg_share(text,double precision,double precision,double precision,boolean),public.sg_stop_share(),public.sg_nearby_friends() to authenticated;
-- Daily report store (also in supabase/daily-report.sql).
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
-- Weekly cap on paid lookups (also in supabase/weekly-cap.sql).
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
