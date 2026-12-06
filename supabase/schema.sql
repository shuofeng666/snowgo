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

-- SnowGo: let people check in at every US ski area in the app (generated by scripts/us-resorts.cjs).
-- Safe to run more than once.
insert into public.sg_resorts(id,lat,lon,pass) values
('alyeska',60.962,-149.089,false),
('arctic-valley',61.25,-149.521,false),
('birch-hill',64.862,-147.627,false),
('eaglecrest',58.267,-134.511,false),
('hillberg',61.274,-149.817,false),
('hilltop',61.141,-149.738,false),
('mount-eyak',60.552,-145.741,false),
('skeetawk',61.743,-149.238,false),
('ski-land-mt-aurora',65.051,-147.41,false),
('cloudmont',34.534,-85.601,false),
('arizona-snowbowl',35.33,-111.698,false),
('mount-lemmon-ski-valley',32.445,-110.783,false),
('sunrise-park',33.956,-109.568,false),
('alta-sierra',35.71,-118.559,false),
('badger-pass',37.658,-119.662,false),
('bear-mountain',34.219,-116.859,false),
('bear-valley',38.483,-120.053,false),
('boreal',39.331,-120.348,false),
('cedar-pass',41.555,-120.266,false),
('china-peak',37.227,-119.157,false),
('coppervale',40.343,-120.904,false),
('dodge-ridge',38.191,-119.939,false),
('donner-ski-ranch',39.323,-120.338,false),
('granlibakken',39.154,-120.154,false),
('homewood',39.077,-120.173,false),
('june-mountain',37.755,-119.075,false),
('kirkwood',38.674,-120.065,false),
('mammoth-mountain',37.64,-119.02,false),
('mountain-high',34.372,-117.686,false),
('mt-baldy',34.274,-117.612,false),
('mt-shasta-ski-park',41.333,-122.197,false),
('northstar-at-tahoe',39.259,-120.137,false),
('palisades-tahoe-alpine-meadows',39.165,-120.243,false),
('palisades-tahoe-olympic-valley',39.192,-120.25,false),
('sierra-at-tahoe',38.796,-120.079,false),
('snow-summit',34.229,-116.892,false),
('snow-valley',34.213,-117.037,false),
('soda-springs',39.318,-120.385,false),
('sugar-bowl',39.301,-120.336,false),
('tahoe-donner-downhill',39.351,-120.264,false),
('arapahoe-basin',39.627,-105.879,false),
('aspen-highlands',39.162,-106.861,false),
('aspen-mountain',39.165,-106.818,false),
('aspen-snowmass',39.186,-106.95,false),
('beaver-creek-resort-arrowhead-mountain',39.6,-106.531,false),
('breckenridge',39.475,-106.079,false),
('buttermilk',39.193,-106.87,false),
('chapman-hill-recreation-area',37.282,-107.868,false),
('colorado-adventure-park',39.937,-105.816,false),
('copper-mountain',39.478,-106.161,false),
('cranor-hill-municipal',38.585,-106.896,false),
('crested-butte',38.899,-106.944,false),
('cuchara',37.344,-105.131,false),
('dutch-henry',39.241,-106.305,false),
('echo-mountain',39.686,-105.521,false),
('eldora',39.933,-105.586,false),
('granby-ranch',40.028,-105.903,false),
('hesperus',37.297,-108.057,false),
('howelson-hill',40.475,-106.837,false),
('kendall-mountain-recreation-area',37.81,-107.662,false),
('keystone',39.572,-105.934,false),
('lake-city',38.01,-107.314,false),
('lees',38.019,-107.669,false),
('loveland-basin',39.678,-105.911,false),
('loveland-valley',39.682,-105.879,false),
('powderhorn',39.061,-108.154,false),
('purgatory',37.623,-107.836,false),
('silverton-mountain',37.88,-107.662,false),
('ski-cooper',39.354,-106.289,false),
('steamboat',40.454,-106.775,false),
('sunlight',39.392,-107.339,false),
('telluride',37.921,-107.847,false),
('vail',39.603,-106.351,false),
('winter-park',39.868,-105.776,false),
('wolf-creek',37.464,-106.786,false),
('lakeridge',41.874,-73.102,false),
('powder-ridge-ct',41.501,-72.741,false),
('crescent-hill',41.394,-95.863,false),
('seven-oaks',42.03,-93.955,false),
('sleepy-hollow-sports-park',41.588,-93.534,false),
('sundown-ia',42.517,-90.823,false),
('bald-mountain',46.57,-115.871,false),
('blizzard-mountain',43.506,-113.564,false),
('bogus-basin-mountain-recreation-area',43.778,-116.094,false),
('brundage-mountain',45.001,-116.143,false),
('chipmunk',44.469,-114.322,false),
('cottonwood-butte',46.073,-116.458,false),
('kelly-canyon',43.641,-111.613,false),
('little',44.928,-116.161,false),
('lookout-pass',47.451,-115.72,false),
('lost-trail',45.696,-113.957,false),
('magic-id',42.186,-114.289,false),
('pebble-creek',42.772,-112.153,false),
('pomerelle',42.314,-113.614,false),
('rotarun',43.495,-114.365,false),
('schweitzer',48.373,-116.618,false),
('silver',47.513,-116.133,false),
('snowhaven',45.868,-116.093,false),
('soldier-mountain',43.489,-114.841,false),
('sun-valley-bald-mountain',43.663,-114.389,false),
('sun-valley-dollar-mountain',43.683,-114.344,false),
('tamarack',44.685,-116.143,false),
('chestnut',42.317,-90.398,false),
('four-lakes-village',41.781,-88.084,false),
('plumtree',42.165,-89.888,false),
('snow-park-at-alpine-hills',42.26,-89.032,false),
('villa-olivia',42.013,-88.222,false),
('paoli-peaks',38.558,-86.51,false),
('perfect-north-slopes',39.146,-84.887,false),
('easton',42.538,-72.593,false),
('mount-greylock',42.632,-73.216,false),
('nashoba-valley',42.542,-71.45,false),
('ski-bradford',42.743,-71.057,false),
('ski-ward',42.3,-71.681,false),
('wisp',39.552,-79.374,false),
('baker-mountain',45.087,-69.909,false),
('big-moose-mountain',45.498,-69.706,false),
('big-rock-mountain',46.524,-67.822,false),
('black-mountain-of-maine',44.58,-70.622,false),
('camden-snow-bowl',44.214,-69.141,false),
('hermon-mountain',44.779,-68.96,false),
('lonesome-pine-trails',47.243,-68.595,false),
('lost-valley',44.14,-70.284,false),
('mount-abram',44.376,-70.712,false),
('mount-jefferson',45.355,-68.283,false),
('pinnacle',44.796,-69.389,false),
('powderhouse-hill',43.236,-70.803,false),
('quarry-road-trails',44.582,-69.657,false),
('quoggy-jo',46.724,-67.929,false),
('saddleback-mountain',44.942,-70.522,false),
('seacoast-snowpark',43.853,-70.455,false),
('spruce-mountain-ski-slope',44.477,-70.205,false),
('sugarloaf',45.049,-70.316,false),
('sunday-river',44.475,-70.878,false),
('titcomb-mountain',44.648,-70.172,false),
('adventure-mountain',46.771,-89.089,false),
('alpine-valley-mi',42.654,-83.524,false),
('big-powderhorn',46.506,-90.093,false),
('big-valley',46.335,-85.521,false),
('bittersweet',42.465,-85.761,false),
('black-river-basin',46.503,-90.005,false),
('boyne-highlands',45.479,-84.942,false),
('boyne-mountain',45.164,-84.944,false),
('caberfae-peaks',44.242,-85.718,false),
('cannonsburg',43.051,-85.504,false),
('covington',46.543,-88.556,false),
('crystal-mountain-mi',44.524,-85.997,false),
('crystella',46.091,-88.342,false),
('gladstone',45.86,-87.037,false),
('hickory-hills',44.769,-85.664,false),
('jackson-creek-summit',46.504,-89.973,false),
('marquette-mountain',46.505,-87.419,false),
('missaukee-mountain',44.392,-85.23,false),
('mont-ripley',47.13,-88.559,false),
('mount-bohemia',47.39,-88.009,false),
('mount-zion',46.475,-90.166,false),
('mt-brighton',42.539,-83.809,false),
('mt-holiday',44.742,-85.515,false),
('mt-holly',42.829,-83.565,false),
('mt-mcsauba',45.335,-85.246,false),
('mulligans-hollow',43.056,-86.239,false),
('norway-mountain',45.791,-87.867,false),
('nubs-nob',45.468,-84.904,false),
('otsego-club',45.037,-84.652,false),
('petoskey-winter-sports-park',45.376,-84.943,false),
('pine-knob',42.744,-83.367,false),
('pine-mountain',45.837,-88.085,false),
('porcupine-mountains-winter-sports-complex',46.815,-89.656,false),
('sault-seal',46.476,-84.345,false),
('schuss-mountain',44.944,-85.136,false),
('silver-mountain',45.888,-84.829,false),
('ski-brule',46.028,-88.706,false),
('snow-snake',43.959,-84.783,false),
('summit-mountain',44.947,-85.187,false),
('swiss-valley-ski-lodge',41.953,-85.825,false),
('the-homestead',44.918,-85.966,false),
('timber-ridge',42.392,-85.784,false),
('treetops-sylvan',45.038,-84.59,false),
('afton-alps',44.853,-92.786,false),
('andes-tower-hills',45.851,-95.62,false),
('buck-hill',44.724,-93.286,false),
('buena-vista',47.658,-94.877,false),
('chester-bowl',46.813,-92.096,false),
('coffee-mill',44.36,-92.043,false),
('detroit-mountain',46.815,-95.784,false),
('giants-ridge',47.571,-92.314,false),
('hyland-hills',44.843,-93.365,false),
('lutsen-mountains',47.657,-90.721,false),
('mount-itasca',47.284,-93.45,false),
('mount-kato',44.13,-94.036,false),
('mount-ski-gull',46.445,-94.378,false),
('powder-ridge',45.344,-94.308,false),
('spirit-mountain',46.715,-92.215,false),
('steeplechase-ski-and-snowboard',44.245,-92.516,false),
('welch-village',44.555,-92.73,false),
('wild-mountain',45.488,-92.709,false),
('hidden-valley',38.535,-90.656,false),
('snow-creek',39.465,-94.969,false),
('bear-canyon',45.604,-110.924,false),
('bear-paw-ski-bowl',48.162,-109.675,false),
('big-sky',45.284,-111.409,false),
('blacktail-mountain',48.023,-114.374,false),
('bridger-bowl',45.823,-110.909,false),
('discovery',46.264,-113.252,false),
('great-divide',46.751,-112.326,false),
('maverick-mountain',45.436,-113.135,false),
('montana-snowbowl',47.023,-114.006,false),
('red-lodge-mountain',45.19,-109.353,false),
('showdown',46.836,-110.708,false),
('teton-pass',47.931,-112.812,false),
('turner-mountain',48.606,-115.643,false),
('whitefish',48.476,-114.324,false),
('yellowstone-club',45.239,-111.431,false),
('appalachian-mountain',36.173,-81.664,false),
('beech',36.191,-81.882,false),
('cataloochee',35.559,-83.09,false),
('hatley-pointe',35.951,-82.507,false),
('sapphire-valley',35.122,-83.059,false),
('sugar',36.127,-81.867,false),
('bottineau-winter-park',48.951,-100.472,false),
('frost-fire-park',48.911,-98.067,false),
('huff-hills',46.626,-100.726,false),
('thrill-hills',46.531,-97.939,false),
('abenaki',43.604,-71.229,false),
('arrowhead-recreation-area',43.362,-72.332,false),
('attitash',44.074,-71.235,false),
('black-mountain',44.172,-71.165,false),
('bretton-woods',44.251,-71.469,false),
('campton-mountain',43.866,-71.61,false),
('cannon-mountain',44.169,-71.702,false),
('cranmore',44.057,-71.099,false),
('crotched-mountain-ski-and-ride',43.008,-71.879,false),
('dartmouth-skiway',43.784,-72.097,false),
('granite-gorge',42.969,-72.213,false),
('gunstock-recreation-area',43.538,-71.365,false),
('kanc-recreation-area',44.054,-71.663,false),
('king-pine',43.866,-71.087,false),
('loon',44.046,-71.64,false),
('mcintyre',43.005,-71.44,false),
('mount-prospect-ski-tow',44.456,-71.574,false),
('mt-eustis',44.297,-71.776,false),
('pats-peak',43.156,-71.795,false),
('proctor',43.43,-71.83,false),
('ragged',43.478,-71.845,false),
('red-hill-outing-club',43.749,-71.418,false),
('storrs-hill',43.633,-72.252,false),
('tenney',43.744,-71.772,false),
('veterans-memorial',43.443,-71.691,false),
('waterville-valley',43.96,-71.541,false),
('whaleback-mountain',43.598,-72.183,false),
('wildcat-mountain',44.257,-71.232,false),
('campgaw-mountain',41.059,-74.198,false),
('angel-fire',36.379,-105.247,false),
('pajarito-mountain',35.892,-106.39,false),
('red-river',36.699,-105.409,false),
('sandia-peak',35.199,-106.446,false),
('sipapu-ski-and-summer',36.15,-105.552,false),
('ski-apache',33.393,-105.8,false),
('ski-cloudcroft',32.948,-105.709,false),
('ski-santa-fe-santa-fe-q38555',35.791,-105.79,false),
('taos-ski-valley',36.579,-105.45,false),
('diamond-peak',39.254,-119.914,false),
('heavenly',38.94,-119.912,false),
('lee-canyon',36.301,-115.68,false),
('mount-rose-ski-tahoe',39.319,-119.884,false),
('sky-tavern',39.334,-119.877,false),
('snobowl-bike-and',40.907,-115.858,false),
('beartown',44.764,-73.586,false),
('brantling-ski-slopes',43.149,-77.067,false),
('bristol-mountain',42.742,-77.415,false),
('buffalo',42.677,-78.696,false),
('camillus',43.037,-76.286,false),
('cazenovia',42.977,-75.856,false),
('chestnut-ridge',42.722,-78.746,false),
('cockaigne',42.265,-79.168,false),
('cortina-valley',42.184,-74.119,false),
('double-h-ranch-hidden-valley',43.377,-73.79,false),
('dry-hill',43.929,-75.902,false),
('dynamite-hill',43.659,-73.796,false),
('emery-park',42.716,-78.591,false),
('hickory',43.471,-73.811,false),
('hunt-hollow',42.643,-77.484,false),
('kissing-bridge',42.6,-78.658,false),
('labrador-mountain',42.739,-76.037,false),
('mount-peter',41.246,-74.293,false),
('mount-pisgah',44.344,-74.127,false),
('newcomb-ski-slope',43.96,-74.176,false),
('northampton-park',43.186,-77.876,false),
('peekn-peak',42.064,-79.741,false),
('ridin-hy',43.632,-73.741,false),
('rocking-horse-ranch',41.691,-74.016,false),
('royal-mountain',43.083,-74.507,false),
('skaneateles',42.915,-76.335,false),
('song',42.771,-76.163,false),
('swain',42.473,-77.856,false),
('titus-mountain',44.754,-74.24,false),
('val-bialas',43.082,-75.249,false),
('victor-constant',41.393,-73.982,false),
('villa-roma',41.763,-74.971,false),
('woods-valley',43.299,-75.379,false),
('alpine-valley',41.529,-81.262,false),
('big-creek',41.648,-81.184,false),
('boston-mills',41.264,-81.566,false),
('brandywine',41.284,-81.553,false),
('mad-river-mountain',40.316,-83.675,false),
('snow-trails',40.671,-82.503,false),
('anthony-lakes',44.959,-118.24,false),
('cooper-spur',45.411,-121.607,false),
('dixie-summit',44.539,-118.598,false),
('ferguson-ridge',45.278,-117.114,false),
('hoodoo',44.404,-121.881,false),
('mount-ashland',42.082,-122.72,false),
('mt-bachelor',43.992,-121.685,false),
('mt-hood-meadows',45.338,-121.659,false),
('mt-hood-skibowl',45.294,-121.772,false),
('timberline-lodge',45.331,-121.724,false),
('warner-canyon',42.233,-120.297,false),
('willamette-pass',43.612,-122.029,false),
('bear-creek-mountain-resort-ski-slopes',40.475,-75.63,false),
('big-bear',41.526,-75.019,false),
('big-boulder-ski-resort-area',41.047,-75.602,false),
('blue-knob',40.294,-78.558,false),
('blue',40.816,-75.513,false),
('boyce-park',40.46,-79.749,false),
('camelback',41.048,-75.353,false),
('eagle-rock',40.927,-76.107,false),
('elk-mountain',41.719,-75.559,false),
('hidden-valley-pa',40.071,-79.253,false),
('jack-frost',41.111,-75.652,false),
('laurel-mountain',40.167,-79.169,false),
('liberty',39.76,-77.369,false),
('locust-lake-village',41.142,-75.56,false),
('montage-mountain',41.353,-75.66,false),
('mount-pleasant-of-edinboro',41.851,-80.075,false),
('mystic-mountain',39.815,-79.549,false),
('pocono-ranch-lands-ski-mountain',41.163,-74.961,false),
('roundtop',40.106,-76.926,false),
('saw-creek-estates',41.127,-75.051,false),
('seven-springs',40.023,-79.303,false),
('shawnee-mountain',41.035,-75.078,false),
('ski-sawmill-family',41.516,-77.29,false),
('skytops',41.24,-75.235,false),
('spring-mountain',40.27,-75.454,false),
('the-hideout',41.431,-75.358,false),
('tussey-mountain',40.768,-77.751,false),
('whitetail',39.744,-77.937,false),
('wissahickon',40.074,-75.275,false),
('yawgoo-valley',41.517,-71.53,false),
('deer-mountain-village',44.306,-103.828,false),
('great-bear-recreation-park',43.577,-96.664,false),
('terry-peak',44.333,-103.832,false),
('ober-mountain',35.706,-83.543,false),
('alta',40.577,-111.628,false),
('beaver-mountain',41.973,-111.552,false),
('brian-head',37.691,-112.847,false),
('brighton',40.599,-111.581,false),
('cherry-peak',41.922,-111.753,false),
('deer-valley',40.615,-111.483,false),
('eagle-point',38.323,-112.379,false),
('mountain-green',41.163,-111.727,false),
('nordic-valley-resort-wolf-mountain',41.302,-111.867,false),
('park-city',40.654,-111.549,false),
('powder-mountain',41.384,-111.764,false),
('snowbasin',41.202,-111.863,false),
('snowbird',40.567,-111.652,false),
('snowland',39.673,-111.325,false),
('solitude',40.613,-111.604,false),
('sundance',40.38,-111.588,false),
('utah-olympic-park',40.708,-111.565,false),
('wasatch-peaks-ranch',41.096,-111.829,false),
('woodward',40.751,-111.584,false),
('bryce',38.813,-78.766,false),
('massanutten',38.398,-78.76,false),
('snowflex',37.353,-79.166,false),
('the-homestead-va',37.995,-79.82,false),
('wintergreen',37.918,-78.94,false),
('ascutney-outdoors',43.462,-72.464,false),
('bellows-falls-ski-tow',43.129,-72.455,false),
('bolton-valley',44.396,-72.854,false),
('brattleboro',42.847,-72.586,false),
('burke',44.58,-71.9,false),
('camp-ethan-allen',44.475,-72.945,false),
('cochrans',44.392,-72.982,false),
('cosmic-hill',44.255,-72.752,false),
('grill-hill',43.729,-72.281,false),
('hardack',44.816,-73.068,false),
('harrington-hill',43.835,-72.371,false),
('jay-peak',44.936,-72.512,false),
('lyndon-outing-club',44.532,-71.984,false),
('mad-river-glen',44.198,-72.925,false),
('northeast-slopes',44.071,-72.253,false),
('plymouth-notch',43.531,-72.75,false),
('saskadena-six',43.663,-72.548,false),
('ski-quechee',43.66,-72.446,false),
('smugglers-notch',44.573,-72.77,false),
('stowe',44.53,-72.79,false),
('the-hermitage-club-at-haystack-mountain',42.924,-72.901,false),
('the-vermont-tech-rope-tow',43.936,-72.611,false),
('49-north',48.292,-117.562,false),
('alpental',47.441,-121.436,false),
('badger-mountain',47.612,-120.13,false),
('bluewood',46.076,-117.852,false),
('crystal-mountain',46.933,-121.486,false),
('echo-valley',47.938,-120.058,false),
('hurricane-ridge',47.972,-123.494,false),
('leavenworth',47.614,-120.67,false),
('loup-loup-ski-bowl',48.392,-119.918,false),
('meany-lodge',47.278,-121.32,false),
('mission-ridge',47.283,-120.412,false),
('mt-baker',48.855,-121.666,false),
('mt-spokane',47.928,-117.113,false),
('sahalie',47.432,-121.416,false),
('sitzmark',48.863,-119.161,false),
('stevens-pass',47.735,-121.088,false),
('summit-west',47.421,-121.422,false),
('three-summits',47.334,-121.331,false),
('white-pass',46.622,-121.394,false),
('alpine-valley-wi',42.733,-88.428,false),
('ausblick',43.133,-88.266,false),
('blackhawk',43.088,-89.557,false),
('bruce-mound-winter-sports-area',44.445,-90.788,false),
('camp-10',45.549,-89.505,false),
('cascade-mountain',43.5,-89.516,false),
('christie-mountain',45.507,-91.384,false),
('christmas-mountain',43.607,-89.861,false),
('crystal-ridge-rock-snowpark',42.922,-88.017,false),
('devils-head',43.423,-89.629,false),
('forest-springs',45.358,-90.22,false),
('fox-hill',43.374,-88.252,false),
('granite-peak',44.925,-89.686,false),
('heiliger-huegel',43.253,-88.313,false),
('kettlebowl',45.271,-88.902,false),
('kewaunee-county-winter-park',44.46,-87.56,false),
('keyes-peak',45.895,-88.298,false),
('little-switzerland',43.337,-88.277,false),
('mont-du-lac',46.65,-92.285,false),
('mt-la-crosse',43.741,-91.182,false),
('nordic-mountain',44.12,-89.183,false),
('nutt-hill',43.751,-87.99,false),
('paul-bunyan',45.324,-88.525,false),
('powers-bluff',44.531,-90.072,false),
('sunburst',43.495,-88.224,false),
('the-mountain-top-at-grand-geneva-resort-and-spa',42.611,-88.388,false),
('triangle-sports-area',44.51,-87.948,false),
('trollhaugen',45.35,-92.62,false),
('tyrol-basin',43.044,-89.785,false),
('whitecap-mountain',46.404,-90.403,false),
('wilmot-mountain',42.498,-88.191,false),
('canaan-valley',39.004,-79.436,false),
('canaan-valley-wv',39.006,-79.436,false),
('oglebay',40.109,-80.652,false),
('snowshoe-mountain',38.425,-80,false),
('timberline-mountain',39.037,-79.395,false),
('winterplace',37.596,-81.118,false),
('antelope-butte',44.607,-107.516,false),
('beartooth-basin-summer',44.977,-109.435,false),
('grand-targhee',43.786,-110.947,false),
('hogadon-basin',42.747,-106.341,false),
('jackson-hole',43.595,-110.849,false),
('meadowlark',44.161,-107.218,false),
('pine-creek',42.096,-110.823,false),
('sleeping-giant-winter-sports-area',44.49,-109.944,false),
('snowy-range',41.338,-106.178,false),
('white-pine',42.973,-109.752,false)
on conflict (id) do nothing;

-- Check-ins made at the resort (location reminder).
alter table public.sg_visits add column if not exists onsite boolean not null default false;
