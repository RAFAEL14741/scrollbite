-- The minimum of the live schema that sql/sellers.sql leans on, for a throwaway local Postgres. Columns, checks, policies
-- and helper bodies are copied from the live database (read Dec 27 2026). cron and storage are stand-ins.
do $$ begin create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; end $$;
alter default privileges revoke execute on functions from public;
create schema auth; create schema private; create schema storage; create schema cron;
grant usage on schema public, auth, storage to anon, authenticated, service_role; grant usage on schema private to authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant execute on function auth.uid() to public;
create table auth.users(id uuid primary key, email text);
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, username text not null unique, name text not null, is_admin boolean not null default false, banned boolean not null default false);
create table private.accounts(user_id uuid primary key references public.profiles(id) on delete cascade, born date, tester boolean not null default false);
create table private.settings(key text primary key, value jsonb not null);
insert into private.settings values ('demo','false'),('posting','true');
create table public.places(id uuid primary key default gen_random_uuid(), osm_id text unique check (osm_id ~ '^(node|way|relation)/[0-9]+$'),
  name text not null check (char_length(name) between 1 and 80), cuisine text check (char_length(cuisine)<=60), kind text not null default 'food' check (kind in ('food','cafes','bars')),
  street text check (char_length(street)<=120), area text check (char_length(area)<=60), lat double precision not null check (lat between 39.8 and 40.2), lng double precision not null check (lng between -75.4 and -74.9),
  created_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(), gone_at timestamptz);
create table public.place_team(place_id uuid not null references public.places(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, role text not null check (role in ('owner','helper')), added_by uuid references public.profiles(id) on delete set null, primary key(place_id,user_id));
create table public.shop_pages(place_id uuid primary key references public.places(id) on delete cascade, live boolean not null default false);
create table public.reviews(id uuid primary key default gen_random_uuid(), place_id uuid references public.places(id) on delete cascade, user_id uuid references public.profiles(id) on delete cascade);
create table private.shop_changes(id serial primary key, place_id uuid references public.places(id) on delete cascade, field text, new jsonb, by_id uuid references public.profiles(id) on delete set null);
create table public.checkins(id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, place_id uuid not null references public.places(id) on delete cascade, day date not null default (now() at time zone 'America/New_York')::date, unique(user_id,place_id,day));
create table public.trips(id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, place_id uuid not null references public.places(id) on delete cascade, answer text, started_at timestamptz not null default now());

create function private.admin() returns boolean language sql stable security definer set search_path to '' as $$ select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin and not p.banned) $$;
create function private.member() returns boolean language sql stable security definer set search_path to '' as $$ select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and not p.banned) $$;
create function private.age(p uuid) returns integer language sql stable security definer set search_path to '' as $$ select extract(year from age((now() at time zone 'America/New_York')::date,(born+interval '1 month')::date))::int from private.accounts where user_id=p $$;
create function private.adult(p uuid) returns boolean language sql stable security definer set search_path to '' as $$ select coalesce(private.age(p)>=18,false) $$;
create function private.is_tester(p uuid) returns boolean language sql stable security definer set search_path to '' as $$ select exists(select 1 from private.accounts where user_id=p and tester) or exists(select 1 from auth.users where id=p and email like '%@try.scrollbite.invalid') $$;
create function private.flag(p text) returns boolean language sql stable security definer set search_path to '' as $$ select coalesce((select value='true'::jsonb from private.settings where key=p),false) $$;
create function private.join_team(p uuid, u uuid, r text, b uuid) returns void language plpgsql security definer set search_path to '' as $$ begin
 insert into public.place_team(place_id,user_id,role,added_by) values(p,u,r,b) on conflict(place_id,user_id) do update set role=case when place_team.role='owner' then 'owner' else excluded.role end; delete from public.reviews where place_id=p and user_id=u;
 insert into public.shop_pages(place_id) values(p) on conflict do nothing; insert into private.shop_changes(place_id,field,new,by_id) values(p,'team',jsonb_build_object('in',u,'role',r),u); end $$;
create function private.place_words() returns trigger language plpgsql set search_path to '' as $$ begin
 if concat_ws(' ',new.name,new.cuisine,new.street,new.area) ~* '(https?:|www\.|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4})' then raise exception 'not a name' using errcode='23514'; end if; return new; end $$;
create trigger place_words before insert on public.places for each row when (auth.uid() is not null) execute function private.place_words();
grant execute on function private.admin(), private.member() to authenticated;
grant select, delete on public.places, public.checkins to authenticated; grant select on public.places to anon;

create table storage.buckets(id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, metadata jsonb, created_at timestamptz default now(), unique(bucket_id,name));
alter table storage.objects enable row level security;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:cardinality(string_to_array(name,'/'))-1] $$;
grant execute on function storage.foldername(text) to public;
insert into storage.buckets(id,name,public) values('clips','clips',true),('avatars','avatars',true),('shops','shops',true);
-- the live policies that could touch another bucket
create function private.room(bucket text) returns boolean language sql stable as $$ select true $$;
create function private.shop_folder(n text) returns boolean language sql stable as $$ select false $$;
create function private.shop_room(n text) returns boolean language sql stable as $$ select false $$;
grant execute on function private.room(text), private.shop_folder(text), private.shop_room(text) to authenticated;
create policy "own folder insert" on storage.objects for insert to authenticated with check (bucket_id = any(array['clips','avatars']) and (select private.member()) and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "own folder read" on storage.objects for select to authenticated using (bucket_id = any(array['clips','avatars']) and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "own folder delete" on storage.objects for delete to authenticated using (bucket_id = any(array['clips','avatars']) and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "owner reads files" on storage.objects for select to authenticated using (bucket_id = any(array['clips','avatars']) and (select private.admin()));
create policy "owner deletes files" on storage.objects for delete to authenticated using (bucket_id = any(array['clips','avatars']) and (select private.admin()));
create policy "shop adds files" on storage.objects for insert to authenticated with check (bucket_id='shops' and private.shop_folder(name) and private.shop_room(name));
create policy "shop lists files" on storage.objects for select to authenticated using (bucket_id='shops' and private.shop_folder(name));
create policy "shop deletes files" on storage.objects for delete to authenticated using (bucket_id='shops' and private.shop_folder(name));
create policy flat_and_limited on storage.objects as restrictive for insert to authenticated with check (bucket_id <> all(array['clips','avatars']) or (array_length(storage.foldername(name),1)=1 and private.room(bucket_id)));
create policy plain_names on storage.objects as restrictive for insert to authenticated with check (bucket_id <> all(array['clips','avatars','shops']) or name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,100}\.(mp4|mov|jpg|jpeg|png|webp)$');

create table cron.job(jobname text primary key, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns void language sql as $$ insert into cron.job values(n,s,c) on conflict(jobname) do update set schedule=excluded.schedule, command=excluded.command $$;
-- the two switch functions as they are live, with their grants: the migration replaces the body and keeps the grants
create function public.app_flags() returns jsonb language sql stable security definer set search_path to '' as $$ select jsonb_object_agg(key,value) from private.settings where key in ('demo','posting') $$;
create function public.owner_flag(p_key text, p_on boolean) returns void language plpgsql security definer set search_path to '' as $$ begin end $$;
grant execute on function public.app_flags() to anon, authenticated, service_role;
grant execute on function public.owner_flag(text,boolean) to authenticated, service_role;
