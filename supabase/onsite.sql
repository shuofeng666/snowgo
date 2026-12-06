-- SnowGo: remember check-ins made at the resort (from the location reminder). Safe to run more than once.
alter table public.sg_visits add column if not exists onsite boolean not null default false;
