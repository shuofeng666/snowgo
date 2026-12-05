-- SnowGo "滑雪日动态": one post per ski day with up to 9 photos and 1 short video.
-- Files live in a private Storage bucket; only you and your accepted buddies can
-- read them. Run once in the Supabase SQL Editor. Safe to run again.
begin;
create table if not exists public.sg_moments(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.sg_profiles on delete cascade,
 resort_id text not null references public.sg_resorts,
 day date not null,
 caption text not null default '' check(char_length(caption)<=500),
 media jsonb not null check(jsonb_typeof(media)='array' and jsonb_array_length(media) between 1 and 10),
 created_at timestamptz not null default now());
alter table public.sg_moments enable row level security;
revoke all on public.sg_moments from anon,authenticated;
grant select,insert,delete on public.sg_moments to authenticated;
drop policy if exists sg_read_moments on public.sg_moments;
create policy sg_read_moments on public.sg_moments for select to authenticated using(user_id=auth.uid() or public.sg_is_friend(user_id));
drop policy if exists sg_insert_moments on public.sg_moments;
create policy sg_insert_moments on public.sg_moments for insert to authenticated with check(user_id=auth.uid());
drop policy if exists sg_delete_moments on public.sg_moments;
create policy sg_delete_moments on public.sg_moments for delete to authenticated using(user_id=auth.uid());
-- Keep space in check: at most 5 posts a day, at most 1 video per post, files only in your own folder.
create or replace function public.sg_moment_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare m jsonb; videos int:=0; begin
 if (select count(*) from public.sg_moments where user_id=new.user_id and created_at>now()-interval '1 day')>=5 then raise exception 'Too many posts today'; end if;
 for m in select * from jsonb_array_elements(new.media) loop
  if jsonb_typeof(m)<>'object' or m->>'type' not in ('image','video') or coalesce(m->>'path','') not like new.user_id::text||'/'||new.id::text||'/%' then raise exception 'Bad media'; end if;
  if m->>'type'='video' then videos:=videos+1; end if;
 end loop;
 if videos>1 then raise exception 'One video per post'; end if;
 return new;
end $$;
drop trigger if exists sg_moment_guard on public.sg_moments;
create trigger sg_moment_guard before insert on public.sg_moments for each row execute function public.sg_moment_guard();
revoke all on function public.sg_moment_guard() from public,anon,authenticated;
-- Private bucket: 20 MB per file, photos and common phone video formats only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('sg-moments','sg-moments',false,20971520,array['image/jpeg','video/mp4','video/quicktime','video/webm'])
 on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists sg_moments_files_read on storage.objects;
create policy sg_moments_files_read on storage.objects for select to authenticated using(bucket_id='sg-moments' and ((storage.foldername(name))[1]=auth.uid()::text or public.sg_is_friend(((storage.foldername(name))[1])::uuid)));
drop policy if exists sg_moments_files_insert on storage.objects;
create policy sg_moments_files_insert on storage.objects for insert to authenticated with check(bucket_id='sg-moments' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists sg_moments_files_delete on storage.objects;
create policy sg_moments_files_delete on storage.objects for delete to authenticated using(bucket_id='sg-moments' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
