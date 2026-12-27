-- sellers.sql: people who sell food without a restaurant (src/sell/PLAN.md, contract in src/db/sellers.js).
-- They send papers, the owner checks them by hand, only then is there a page. The switch is private.settings 'sellers', off.
-- One transaction; safe to run twice. Test: bash test/sellers.sql.sh (never against the live database).
begin;

insert into private.settings(key,value) values ('sellers','false') on conflict (key) do nothing;

-- ---- tables. Private: no grants at all; only the functions below touch them.
create table if not exists private.sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  state text not null default 'draft' check (state in ('draft','sent','fix','approved','paused','refused')),
  name text check (char_length(name) between 1 and 80),
  kind text check (kind in ('truck','popup','caterer','kitchen')),
  food text check (char_length(food) <= 60),
  legal_name text check (char_length(legal_name) <= 100),
  license_no text check (char_length(license_no) <= 40),
  license_until date, insured_until date, inspected_on date,
  phone text check (char_length(phone) <= 40),
  instagram text check (char_length(instagram) <= 30),
  kitchen_name text check (char_length(kitchen_name) <= 100),
  kitchen_phone text check (char_length(kitchen_phone) <= 40),
  allergens text check (char_length(allergens) <= 400),
  area text check (char_length(area) <= 60),
  note text check (char_length(note) <= 500),
  place_id uuid unique references public.places(id) on delete set null,
  sends timestamptz[] not null default '{}',
  sent_at timestamptz,
  checks jsonb check (pg_column_size(checks) < 1000),
  checked_on date,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  renew jsonb check (pg_column_size(renew) < 300), -- new dates that wait for the owner: { license_until, insured_until, at }
  created_at timestamptz not null default now()
);
create table if not exists private.seller_papers (
  seller_id uuid not null references private.sellers(id) on delete cascade,
  kind text not null check (kind in ('license','inspection','insurance','kitchen')),
  path text not null check (char_length(path) <= 200),
  at timestamptz not null default now(),
  primary key (seller_id, kind)
);
create table if not exists private.seller_spots (
  place_id uuid primary key references public.places(id) on delete cascade,
  seller_id uuid not null references private.sellers(id) on delete cascade,
  lat double precision not null check (lat between 39.8 and 40.2),
  lng double precision not null check (lng between -75.4 and -74.9),
  street text check (char_length(street) <= 120),
  starts_at timestamptz not null, ends_at timestamptz not null,
  check (ends_at > starts_at and ends_at - starts_at <= interval '14 hours')
);
-- Every place that was ever made for a seller. It outlives the seller's row (account deleted), so nobody can check in there afterwards.
create table if not exists private.seller_places (place_id uuid primary key references public.places(id) on delete cascade);
alter table private.sellers enable row level security;
alter table private.seller_papers enable row level security;
alter table private.seller_spots enable row level security;
alter table private.seller_places enable row level security;
revoke all on private.sellers, private.seller_papers, private.seller_spots, private.seller_places from public, anon, authenticated;

-- ---- helpers
create or replace function private.seller_today() returns date language sql stable set search_path to '' as
$$ select (now() at time zone 'America/New_York')::date $$;

-- Approved, both dates still good (tested live, not by the nightly job), not banned.
create or replace function private.seller_good(s private.sellers) returns boolean language sql stable security definer set search_path to '' as
$$ select coalesce(s.state='approved' and s.license_until>=private.seller_today() and s.insured_until>=private.seller_today()
     and exists(select 1 from public.profiles p where p.id=s.user_id and not p.banned), false) $$;

create or replace function private.seller_live(p uuid) returns boolean language sql stable security definer set search_path to '' as
$$ select exists(select 1 from private.seller_spots t join private.sellers s on s.id=t.seller_id join public.places pl on pl.id=t.place_id
     where t.place_id=p and pl.gone_at is null and t.starts_at<=now() and t.ends_at>now() and private.seller_good(s)) $$;

-- May the person signed in write here? null = yes, else the reason. A test account is told 'off', like the switch.
create or replace function private.seller_gate() returns text language plpgsql stable security definer set search_path to '' as $$
declare me uuid:=auth.uid(); begin
  if not private.member() then return 'signin'; end if;
  if private.age(me) is null then return 'birthday'; end if;
  if not private.adult(me) then return 'adult'; end if;
  if private.is_tester(me) or not (private.flag('sellers') or private.admin()) then return 'off'; end if;
  return null; end $$;

-- Papers may be added: before approval, or when something runs out within 30 days.
create or replace function private.seller_writes(s private.sellers) returns boolean language sql stable set search_path to '' as
$$ select coalesce(s.state in ('draft','fix') or (s.state='approved' and least(s.license_until,s.insured_until)<=private.seller_today()+30), false) $$;

-- The upload policy of the bucket "papers": own folder, plain name, the right state, at most 20 files a person.
create or replace function private.paper_room(n text) returns boolean language plpgsql volatile security definer set search_path to '' as $$
declare me uuid:=auth.uid(); s private.sellers; begin
  if private.seller_gate() is not null then return false; end if;
  if n is null or n !~ ('^'||me::text||'/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp|pdf)$') then return false; end if;
  select * into s from private.sellers where user_id=me;
  if not found or not private.seller_writes(s) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('papers'||me::text));
  return (select count(*) from storage.objects where bucket_id='papers' and name like me::text||'/%') < 20; end $$;

create or replace function private.seller_json(s private.sellers) returns jsonb language sql stable security definer set search_path to '' as
$$ select jsonb_build_object('id',s.id,'state',s.state,'name',s.name,'kind',s.kind,'food',s.food,'legal_name',s.legal_name,'license_no',s.license_no,
  'license_until',s.license_until,'insured_until',s.insured_until,'inspected_on',s.inspected_on,'phone',s.phone,'instagram',s.instagram,
  'kitchen_name',s.kitchen_name,'kitchen_phone',s.kitchen_phone,'allergens',s.allergens,'area',s.area,'note',s.note,'place_id',s.place_id,'renew',s.renew,
  'papers',coalesce((select jsonb_agg(jsonb_build_object('kind',p.kind,'path',p.path,'at',p.at) order by p.kind) from private.seller_papers p where p.seller_id=s.id),'[]'::jsonb),
  'spot',(select jsonb_build_object('lat',t.lat,'lng',t.lng,'street',t.street,'from',t.starts_at,'until',t.ends_at) from private.seller_spots t where t.seller_id=s.id and t.ends_at>now() limit 1)) $$;

-- Off the map: the spot goes, the place is hidden and its page closed.
create or replace function private.seller_hide(p uuid) returns void language plpgsql security definer set search_path to '' as $$
begin
  if p is null then return; end if;
  delete from private.seller_spots where place_id=p;
  update public.places set gone_at=coalesce(gone_at,now()), street=null where id=p;
  update public.shop_pages set live=false where place_id=p; end $$;

-- The account was deleted: the place may stay (others' visits hang on it) but never shows again, and keeps no address.
create or replace function private.seller_gone() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if old.place_id is not null then
    perform private.seller_hide(old.place_id);
    update public.places set lat=40.0362, lng=-75.0465 where id=old.place_id;
  end if;
  return old; end $$;
drop trigger if exists seller_gone on private.sellers;
create trigger seller_gone after delete on private.sellers for each row execute function private.seller_gone();

-- Nobody checks in at, or starts a trip to, a seller's place without a live spot. check_in() itself is not changed:
-- its insert raises P0001 'Not out right now.', so the caller gets an error with that sentence (HTTP 400), not {ok:false}.
-- A trip is skipped silently instead: trip_start answers null, and whatever else starts trips (events) keeps working.
create or replace function private.seller_checkin() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists(select 1 from private.seller_places where place_id=new.place_id) and not private.seller_live(new.place_id) then
    raise exception 'Not out right now.' using errcode='P0001'; end if;
  return new; end $$;
create or replace function private.seller_trip() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists(select 1 from private.seller_places where place_id=new.place_id) and not private.seller_live(new.place_id) then return null; end if;
  return new; end $$;
drop trigger if exists seller_live on public.checkins;
create trigger seller_live before insert on public.checkins for each row execute function private.seller_checkin();
drop trigger if exists seller_live on public.trips;
create trigger seller_live before insert on public.trips for each row execute function private.seller_trip();

-- ---- the seller
create or replace function public.seller_mine() returns jsonb language sql stable security definer set search_path to '' as
$$ select private.seller_json(s) from private.sellers s where s.user_id=auth.uid() and private.member() $$;

create or replace function public.seller_save(p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid:=auth.uid(); g text:=private.seller_gate(); s private.sellers; f text; v text; vals jsonb:='{}'; d date; top int; begin
  if g is not null then return jsonb_build_object('ok',false,'reason',g); end if;
  if p is null or jsonb_typeof(p)<>'object' then return jsonb_build_object('ok',false,'reason','bad','field',null); end if;
  -- Only these are ever read from p: state, place_id, note and the rest are ignored.
  foreach f in array array['name','kind','food','legal_name','license_no','license_until','insured_until','inspected_on','phone','instagram','kitchen_name','kitchen_phone','allergens','area'] loop
    if not p ? f then continue; end if;
    v:=nullif(btrim(p->>f, E' \t\r\n'),'');
    if v is not null then
      if f='kind' then
        if v not in ('truck','popup','caterer','kitchen') then return jsonb_build_object('ok',false,'reason','bad','field',f); end if;
      elsif f in ('license_until','insured_until','inspected_on') then
        begin
          if v !~ '^\d{4}-\d\d-\d\d$' then raise exception 'date'; end if;
          d:=v::date;
          if d<'2000-01-01' or d>'2100-01-01' or (f='inspected_on' and d>private.seller_today()) then raise exception 'date'; end if;
        exception when others then return jsonb_build_object('ok',false,'reason','bad','field',f); end;
      else
        if f='instagram' then v:=nullif(regexp_replace(v,'^@',''),''); end if;
        top:=case f when 'name' then 80 when 'food' then 60 when 'legal_name' then 100 when 'license_no' then 40 when 'phone' then 40 when 'instagram' then 30
                    when 'kitchen_name' then 100 when 'kitchen_phone' then 40 when 'allergens' then 400 else 60 end;
        if v is not null and (char_length(v)>top or (f='instagram' and v !~ '^[A-Za-z0-9._]+$')
            or (f in ('name','food','area') and v ~* '(https?:|www\.|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4})')
            or (f='name' and v ~* '(scrollbite|official|support)')) then
          return jsonb_build_object('ok',false,'reason','bad','field',f); end if;
      end if;
    end if;
    vals:=vals||jsonb_build_object(f,v);
  end loop;
  select * into s from private.sellers where user_id=me for update;
  if not found then
    insert into private.sellers(user_id) values(me) on conflict (user_id) do nothing;
    select * into s from private.sellers where user_id=me for update;
  end if;
  if s.state not in ('draft','fix') then
    if s.state<>'approved' then return jsonb_build_object('ok',false,'reason','locked'); end if;
    -- Approved: only phone, instagram and allergens may change. Sending the other fields back unchanged is fine.
    for f in select jsonb_object_keys(vals) loop
      if f not in ('phone','instagram','allergens') and (vals->>f) is distinct from (to_jsonb(s)->>f) then return jsonb_build_object('ok',false,'reason','locked','field',f); end if;
    end loop;
    if vals ? 'phone' and vals->>'phone' is null then return jsonb_build_object('ok',false,'reason','bad','field','phone'); end if;
  end if;
  s:=jsonb_populate_record(s,vals);
  update private.sellers set name=s.name,kind=s.kind,food=s.food,legal_name=s.legal_name,license_no=s.license_no,license_until=s.license_until,
    insured_until=s.insured_until,inspected_on=s.inspected_on,phone=s.phone,instagram=s.instagram,kitchen_name=s.kitchen_name,
    kitchen_phone=s.kitchen_phone,allergens=s.allergens,area=s.area where id=s.id;
  return jsonb_build_object('ok',true); end $$;

create or replace function public.seller_paper(p_kind text, p_path text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid:=auth.uid(); g text:=private.seller_gate(); s private.sellers; begin
  if g is not null then return jsonb_build_object('ok',false,'reason',g); end if;
  select * into s from private.sellers where user_id=me for update;
  if not found or not private.seller_writes(s) then return jsonb_build_object('ok',false,'reason','locked'); end if;
  if p_kind is null or p_kind not in ('license','inspection','insurance','kitchen') or p_path is null
     or p_path !~ ('^'||me::text||'/'||p_kind||'-[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp|pdf)$')
     or not exists(select 1 from storage.objects where bucket_id='papers' and name=p_path) then
    return jsonb_build_object('ok',false,'reason','bad'); end if;
  insert into private.seller_papers(seller_id,kind,path) values(s.id,p_kind,p_path)
    on conflict (seller_id,kind) do update set path=excluded.path, at=now();
  return jsonb_build_object('ok',true); end $$;

create or replace function public.seller_send() returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid:=auth.uid(); g text:=private.seller_gate(); s private.sellers; j jsonb; miss text[]:='{}'; f text; late text[]:='{}'; recent timestamptz[]; begin
  if g is not null then return jsonb_build_object('ok',false,'reason',g); end if;
  select * into s from private.sellers where user_id=me for update;
  if s.id is not null and s.state not in ('draft','fix') then return jsonb_build_object('ok',false,'reason','locked'); end if;
  j:=coalesce(to_jsonb(s),'{}');
  foreach f in array array['name','kind','food','legal_name','license_no','license_until','insured_until','inspected_on','phone','area','kitchen_name','kitchen_phone'] loop
    if f like 'kitchen%' and s.kind is distinct from 'kitchen' then continue; end if;
    if j->>f is null then miss:=miss||f; end if;
  end loop;
  foreach f in array array['license','inspection','insurance','kitchen'] loop
    if f='kitchen' and s.kind is distinct from 'kitchen' then continue; end if;
    if not exists(select 1 from private.seller_papers where seller_id=s.id and kind=f) then miss:=miss||f; end if;
  end loop;
  if cardinality(miss)>0 then return jsonb_build_object('ok',false,'reason','missing','missing',to_jsonb(miss)); end if;
  if s.license_until<private.seller_today() then late:=late||'license_until'::text; end if;
  if s.insured_until<private.seller_today() then late:=late||'insured_until'::text; end if;
  if cardinality(late)>0 then return jsonb_build_object('ok',false,'reason','expired','missing',to_jsonb(late)); end if;
  recent:=array(select t from unnest(s.sends) t where t>now()-interval '1 day');
  if cardinality(recent)>=5 then return jsonb_build_object('ok',false,'reason','slow'); end if;
  update private.sellers set state='sent', sent_at=now(), note=null, checks=null, sends=recent||now() where id=s.id;
  return jsonb_build_object('ok',true); end $$;

-- A license or an insurance that runs out within 30 days, or already did: the new date waits for the owner, nothing changes until he says yes.
-- Every date that is sent needs its new paper first (uploaded in the last 7 days).
create or replace function public.seller_renew(p_license date default null, p_insured date default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare g text:=private.seller_gate(); s private.sellers; begin
  if g is not null then return jsonb_build_object('ok',false,'reason',g); end if;
  select * into s from private.sellers where user_id=auth.uid() for update;
  if not found or s.state<>'approved' or not private.seller_writes(s) then return jsonb_build_object('ok',false,'reason','locked'); end if;
  if p_license is null and p_insured is null then return jsonb_build_object('ok',false,'reason','missing'); end if;
  if p_license<=s.license_until or p_insured<=s.insured_until or p_license<private.seller_today() or p_insured<private.seller_today()
     or p_license>private.seller_today()+3660 or p_insured>private.seller_today()+3660 then return jsonb_build_object('ok',false,'reason','date'); end if;
  if (p_license is not null and not exists(select 1 from private.seller_papers where seller_id=s.id and kind='license' and at>now()-interval '7 days'))
     or (p_insured is not null and not exists(select 1 from private.seller_papers where seller_id=s.id and kind='insurance' and at>now()-interval '7 days')) then
    return jsonb_build_object('ok',false,'reason','missing'); end if;
  update private.sellers set renew=jsonb_strip_nulls(jsonb_build_object('license_until',p_license,'insured_until',p_insured,'at',now())), note=null where id=s.id;
  return jsonb_build_object('ok',true); end $$;

-- One spot per place, so a new one replaces the old one. places.lat/lng moves the moment a spot is saved, also for a
-- later one: that is safe because there is no other spot it could be taking the place away from, and until it starts
-- nobody can check in there and sellers_checked says when it starts. The one case that would break it, planning a
-- later spot while one is live (which would end the live one without saying so), is refused with 'time': end it first.
create or replace function public.seller_spot(p_lat double precision, p_lng double precision, p_street text, p_from timestamptz, p_until timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid:=auth.uid(); g text:=private.seller_gate(); s private.sellers; st text:=nullif(btrim(p_street),''); begin
  if g is not null then return jsonb_build_object('ok',false,'reason',g); end if;
  select * into s from private.sellers where user_id=me for update;
  if not found or s.state<>'approved' then return jsonb_build_object('ok',false,'reason','state'); end if;
  if not private.seller_good(s) then return jsonb_build_object('ok',false,'reason','expired'); end if;
  if p_lat is null or p_lng is null or not (p_lat between 39.8 and 40.2 and p_lng between -75.4 and -74.9) or s.place_id is null
     or char_length(st)>120 or coalesce(st ~* '(https?:|www\.|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4})',false) then
    return jsonb_build_object('ok',false,'reason','place'); end if;
  if p_from is null or p_until is null or not isfinite(p_from) or not isfinite(p_until) then return jsonb_build_object('ok',false,'reason','time'); end if;
  if not (p_until>p_from and p_until>now() and p_until-p_from<=interval '14 hours' and p_from<=now()+interval '14 days')
     or (p_from>now() and private.seller_live(s.place_id)) then return jsonb_build_object('ok',false,'reason','time'); end if;
  if (p_from at time zone 'America/New_York')::date > least(s.license_until,s.insured_until) then return jsonb_build_object('ok',false,'reason','expired'); end if;
  update public.places set lat=p_lat, lng=p_lng, street=st where id=s.place_id;
  insert into private.seller_spots(place_id,seller_id,lat,lng,street,starts_at,ends_at) values(s.place_id,s.id,p_lat,p_lng,st,p_from,p_until)
    on conflict (place_id) do update set seller_id=excluded.seller_id,lat=excluded.lat,lng=excluded.lng,street=excluded.street,starts_at=excluded.starts_at,ends_at=excluded.ends_at;
  return jsonb_build_object('ok',true); end $$;

-- Taking yourself off the map works also when the switch is off.
create or replace function public.seller_spot_end() returns jsonb language plpgsql security definer set search_path to '' as $$
declare s private.sellers; begin
  if not private.member() then return jsonb_build_object('ok',false,'reason','signin'); end if;
  select * into s from private.sellers where user_id=auth.uid();
  if not found then return jsonb_build_object('ok',false,'reason','state'); end if;
  delete from private.seller_spots where seller_id=s.id;
  return jsonb_build_object('ok',true); end $$;

-- ---- everybody. Nothing personal: no name, no license number, no phone, no papers. A spot only while it is live or announced.
create or replace function public.sellers_checked() returns jsonb language sql stable security definer set search_path to '' as
$$ select (select coalesce(jsonb_agg(jsonb_build_object('place_id',s.place_id,'kind',s.kind,'checked_on',s.checked_on,
     'spot',(select jsonb_build_object('street',t.street,'from',t.starts_at,'until',t.ends_at,'lat',t.lat,'lng',t.lng) from private.seller_spots t where t.place_id=s.place_id and t.ends_at>now()))
     order by s.checked_on, s.place_id),'[]'::jsonb)
   from private.sellers s join public.places p on p.id=s.place_id and p.gone_at is null where private.seller_good(s))
   -- Hidden ones (paused, papers ran out): only that they are not out. Without this the app would call them closed for good, which is not true.
   || (select coalesce(jsonb_agg(jsonb_build_object('place_id',x.place_id,'off',true) order by x.place_id),'[]'::jsonb) from private.seller_places x
        where not exists(select 1 from private.sellers s join public.places p on p.id=s.place_id and p.gone_at is null where s.place_id=x.place_id and private.seller_good(s))) $$;

-- ---- the owner
create or replace function public.owner_sellers() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.admin() then raise exception 'owner only' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(private.seller_json(s)||jsonb_build_object('who',p.name,'username',p.username,'sent_at',s.sent_at,'checks',s.checks,'checked_on',s.checked_on) order by s.sent_at, s.created_at)
    from private.sellers s join public.profiles p on p.id=s.user_id where s.state<>'draft'),'[]'::jsonb); end $$;

-- renew: the new dates count from now on. norenew: they do not, with a note; the old dates stay.
-- approve: from 'sent'. fix: from sent, approved, paused. refuse: from any but draft and refused. pause: from approved. resume: from paused.
create or replace function public.owner_seller(p_id uuid, p_do text, p_note text default null, p_checks jsonb default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s private.sellers; n text:=btrim(coalesce(p_note,''), E' \t\r\n'); need text[]; k text; pl uuid; valid boolean; begin
  if not private.admin() then raise exception 'owner only' using errcode='42501'; end if;
  select * into s from private.sellers where id=p_id for update;
  if not found then return jsonb_build_object('ok',false,'reason','gone'); end if;
  if p_do is null or p_do not in ('approve','fix','refuse','pause','resume','renew','norenew') then return jsonb_build_object('ok',false,'reason','bad'); end if;
  if not (case p_do when 'approve' then s.state='sent' when 'fix' then s.state in ('sent','approved','paused') when 'refuse' then s.state in ('sent','fix','approved','paused')
          when 'pause' then s.state='approved' when 'renew' then s.state='approved' and s.renew is not null when 'norenew' then s.state='approved' and s.renew is not null else s.state='paused' end) then return jsonb_build_object('ok',false,'reason','state'); end if;
  if p_do in ('fix','refuse','pause','norenew') and (char_length(n)<3 or char_length(n)>500) then return jsonb_build_object('ok',false,'reason','note'); end if;
  valid:=coalesce(least(s.license_until,s.insured_until)>=private.seller_today(),false) and exists(select 1 from public.profiles where id=s.user_id and not banned);

  if p_do='approve' then
    need:=array['name','date','fits','city','insured']; if s.kind='kitchen' then need:=need||'kitchen'::text; end if;
    foreach k in array need loop
      if p_checks is null or (p_checks->k) is distinct from 'true'::jsonb then return jsonb_build_object('ok',false,'reason','checks'); end if;
    end loop;
    if not valid then return jsonb_build_object('ok',false,'reason','expired'); end if;
    pl:=s.place_id;
    if pl is null then
      -- The middle of Mayfair until the first spot. With no live spot it is never "here" (triggers above, sellers_checked).
      insert into public.places(osm_id,name,cuisine,kind,area,lat,lng,created_by) values(null,s.name,s.food,'food',s.area,40.0362,-75.0465,null) returning id into pl;
    else update public.places set name=s.name, cuisine=s.food, area=s.area, gone_at=null where id=pl; end if;
    insert into private.seller_places(place_id) values(pl) on conflict do nothing;
    perform private.join_team(pl,s.user_id,'owner',auth.uid());
    update public.shop_pages set live=true where place_id=pl;
    update private.sellers set state='approved', place_id=pl, checked_on=private.seller_today(), note=null,
      checks=(select jsonb_object_agg(x,true) from unnest(need) x) where id=s.id;
  elsif p_do='norenew' then update private.sellers set renew=null, note=n where id=s.id;
  elsif p_do='renew' then
    s.license_until:=coalesce((s.renew->>'license_until')::date,s.license_until); s.insured_until:=coalesce((s.renew->>'insured_until')::date,s.insured_until);
    update private.sellers set license_until=s.license_until, insured_until=s.insured_until, renew=null, note=null, checked_on=private.seller_today() where id=s.id;
    -- Only what the nightly job hid comes back by itself, and only when both dates are good now.
    if least(s.license_until,s.insured_until)>=private.seller_today() then update public.places set gone_at=null where id=s.place_id; end if;
  elsif p_do='resume' then
    if not valid then return jsonb_build_object('ok',false,'reason','expired'); end if;
    update public.places set gone_at=null where id=s.place_id;
    update public.shop_pages set live=true where place_id=s.place_id;
    update private.sellers set state='approved', note=null where id=s.id;
  else
    perform private.seller_hide(s.place_id);
    update private.sellers set renew=null, state=case p_do when 'fix' then 'fix' when 'refuse' then 'refused' else 'paused' end, note=n where id=s.id;
  end if;
  update private.sellers set decided_by=auth.uid(), decided_at=now() where id=s.id;
  return jsonb_build_object('ok',true); end $$;

-- ---- every night
create or replace function private.seller_sweep() returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.places p set gone_at=now() from private.sellers s where s.place_id=p.id and p.gone_at is null and s.state='approved' and not private.seller_good(s);
  delete from private.seller_spots t using private.sellers s where s.id=t.seller_id and (t.ends_at<now()-interval '1 day' or (s.state='approved' and not private.seller_good(s))); end $$;

-- Files cannot be deleted from SQL (storage refuses it). This lists what should be deleted by hand, in the dashboard or
-- with the Storage API as the owner: papers of refused sellers, of deleted accounts, and ones a newer paper replaced.
-- In the SQL editor: select * from private.seller_trash();
create or replace function private.seller_trash() returns table(path text, why text) language sql stable security definer set search_path to '' as
$$ select o.name, case when s.id is null then 'no seller' when s.state='refused' then 'refused' else 'replaced or not used' end
     from storage.objects o left join private.sellers s on s.user_id::text=split_part(o.name,'/',1)
    where o.bucket_id='papers' and (s.id is null or s.state='refused'
      or (o.created_at<now()-interval '1 day' and not exists(select 1 from private.seller_papers p where p.seller_id=s.id and p.path=o.name))) $$;

-- ---- who may call what
revoke all on function private.seller_today(), private.seller_good(private.sellers), private.seller_live(uuid), private.seller_gate(), private.seller_writes(private.sellers),
  private.paper_room(text), private.seller_json(private.sellers), private.seller_hide(uuid), private.seller_gone(), private.seller_checkin(), private.seller_trip(),
  private.seller_sweep(), private.seller_trash() from public, anon, authenticated;
grant execute on function private.paper_room(text) to authenticated; -- the storage policy runs as the person
revoke all on function public.seller_mine(), public.seller_save(jsonb), public.seller_paper(text,text), public.seller_send(), public.seller_renew(date,date),
  public.seller_spot(double precision,double precision,text,timestamptz,timestamptz), public.seller_spot_end(), public.sellers_checked(),
  public.owner_sellers(), public.owner_seller(uuid,text,text,jsonb) from public, anon;
grant execute on function public.seller_mine(), public.seller_save(jsonb), public.seller_paper(text,text), public.seller_send(), public.seller_renew(date,date),
  public.seller_spot(double precision,double precision,text,timestamptz,timestamptz), public.seller_spot_end(), public.sellers_checked(),
  public.owner_sellers(), public.owner_seller(uuid,text,text,jsonb) to authenticated;
grant execute on function public.sellers_checked() to anon;

-- ---- the private bucket. No update policy: a file is never overwritten.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('papers','papers',false,8388608,array['image/jpeg','image/png','image/webp','application/pdf'])
  on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "papers add" on storage.objects;
create policy "papers add" on storage.objects for insert to authenticated with check (bucket_id='papers' and private.paper_room(name));
drop policy if exists "papers own read" on storage.objects;
create policy "papers own read" on storage.objects for select to authenticated using (bucket_id='papers' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "papers owner read" on storage.objects;
create policy "papers owner read" on storage.objects for select to authenticated using (bucket_id='papers' and (select private.admin()));
drop policy if exists "papers owner delete" on storage.objects;
create policy "papers owner delete" on storage.objects for delete to authenticated using (bucket_id='papers' and (select private.admin()));

-- ---- the switch: the live definitions of Dec 27 2026 with 'sellers' added, nothing else changed
create or replace function public.app_flags() returns jsonb language sql stable security definer set search_path to '' as
$function$ select jsonb_object_agg(key,value) from private.settings where key in ('demo','open_join','google','email','chat','ask','push','posting','sellers') $function$;
create or replace function public.owner_flag(p_key text, p_on boolean) returns void language plpgsql security definer set search_path to '' as
$function$ begin
 if not private.admin() then raise exception 'owner only' using errcode='42501'; end if;
 update private.settings set value=to_jsonb(coalesce(p_on,false)) where key=p_key and key in ('demo','open_join','google','email','chat','ask','push','posting','sellers'); if not found then raise exception 'no such switch' using errcode='22023'; end if; end $function$;

-- 4:05 and 5:05 UTC: just after midnight in Philadelphia, summer and winter.
select cron.schedule('seller_sweep','5 4,5 * * *','select private.seller_sweep()');
commit;
