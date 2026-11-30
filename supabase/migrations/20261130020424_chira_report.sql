begin;
create schema chira_report_private;
revoke all on schema chira_report_private from public, anon, authenticated;
grant usage on schema chira_report_private to service_role;

create table chira_report_private.settings (
  singleton boolean primary key default true check (singleton),
  intake_enabled boolean not null default false,
  stats_enabled boolean not null default false
);
insert into chira_report_private.settings default values;

create table chira_report_private.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table chira_report_private.entities (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(btrim(label)) between 3 and 120),
  active boolean not null default false
);
create table chira_report_private.entity_scope (
  entity_id uuid references chira_report_private.entities(id) on delete cascade,
  district integer check (district between 200601 and 200608),
  primary key (entity_id,district)
);
create table chira_report_private.entity_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  entity_id uuid not null references chira_report_private.entities(id) on delete cascade
);
create table chira_report_private.incidents (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  district integer not null check (district between 200601 and 200608),
  category text not null check (category in ('agua_estancada','residuos','desague','inundacion','vectores','otro')),
  description text not null check (length(btrim(description)) between 20 and 1000),
  grid_y integer,
  grid_x integer,
  status text not null default 'recibido' check (status in ('recibido','pendiente','validado','derivado','en_atencion','solucionado','archivado','rechazado')),
  entity_id uuid references chira_report_private.entities(id),
  duplicate_of uuid references chira_report_private.incidents(id),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  check ((grid_y is null and grid_x is null) or
    (grid_y is not null and grid_x is not null and grid_y between -275 and -210 and grid_x between -4070 and -4005)),
  check (duplicate_of is distinct from id)
);
create index chira_report_candidates on chira_report_private.incidents(district,category,created_at desc);
create index chira_report_queue on chira_report_private.incidents(status,created_at desc,id);

create table chira_report_private.photos (
  incident_id uuid primary key references chira_report_private.incidents(id),
  jpeg bytea not null check (octet_length(jpeg) between 64 and 409600)
);
create table chira_report_private.events (
  id bigint generated always as identity primary key,
  incident_id uuid not null references chira_report_private.incidents(id),
  previous text,
  status text not null,
  actor_id uuid,
  entity_id uuid,
  reference text,
  created_at timestamptz not null default clock_timestamp()
);
create index chira_report_timeline on chira_report_private.events(incident_id,id);
create table chira_report_private.evidence_access (
  id bigint generated always as identity primary key,
  incident_id uuid not null references chira_report_private.incidents(id),
  actor_id uuid not null,
  created_at timestamptz not null default clock_timestamp()
);
create table chira_report_private.rate_buckets (
  bucket bigint not null,
  action text not null,
  fingerprint text not null,
  used integer not null,
  primary key (bucket,action,fingerprint)
);
create table chira_report_private.snapshots (
  period date primary key,
  cells jsonb not null,
  created_at timestamptz not null default clock_timestamp()
);

do $$
declare table_name text;
begin
  foreach table_name in array array['settings','moderators','entities','entity_scope','entity_members',
    'incidents','photos','events','evidence_access','rate_buckets','snapshots'] loop
    execute format('alter table chira_report_private.%I enable row level security', table_name);
    execute format('revoke all on chira_report_private.%I from public, anon, authenticated, service_role', table_name);
    execute format('create policy server_only on chira_report_private.%I to service_role using (true) with check (true)', table_name);
  end loop;
end $$;

grant select on all tables in schema chira_report_private to service_role;
grant insert on chira_report_private.incidents, chira_report_private.photos,
  chira_report_private.events, chira_report_private.evidence_access, chira_report_private.rate_buckets to service_role;
grant update (status, updated_at, entity_id, duplicate_of) on chira_report_private.incidents to service_role;
grant update (used), delete on chira_report_private.rate_buckets to service_role;
grant usage on all sequences in schema chira_report_private to service_role;

create function public.chira_report_modes() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('intake', intake_enabled,'statistics',stats_enabled)
  from chira_report_private.settings where singleton
$$;

-- Atomic quotas for verified requests. The window key and fingerprint carry no raw IP.
create function public.chira_report_rate(p_action text,p_fingerprint text) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare window_key bigint := floor(extract(epoch from clock_timestamp())/900);
  global_limit integer; client_limit integer;
begin
  if not (select intake_enabled from chira_report_private.settings where singleton) then return false; end if;
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$' then return false; end if;
  case p_action
    when 'verify' then global_limit:=400; client_limit:=80;
    when 'submit' then global_limit:=80; client_limit:=5;
    when 'track' then global_limit:=240; client_limit:=25;
    else return false;
  end case;
  delete from chira_report_private.rate_buckets where bucket < window_key-192;
  insert into chira_report_private.rate_buckets as b values(window_key,p_action,p_fingerprint,1)
    on conflict (bucket,action,fingerprint) do update set used=b.used+1 where b.used<client_limit;
  if not found then return false; end if;
  insert into chira_report_private.rate_buckets as b values(window_key,p_action,'*',1)
    on conflict (bucket,action,fingerprint) do update set used=b.used+1 where b.used<global_limit;
  return found;
end $$;

create function public.chira_report_submit(p_code_hash text,p_request_hash text,p_district integer,
  p_category text,p_description text,p_grid_y integer,p_grid_x integer,p_photo bytea)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare incident chira_report_private.incidents%rowtype;
begin
  if not (select intake_enabled from chira_report_private.settings where singleton) then
    return '{"error":"disabled"}'::jsonb;
  end if;
  insert into chira_report_private.incidents(code_hash,request_hash,district,category,description,grid_y,grid_x)
  values(p_code_hash,p_request_hash,p_district,p_category,btrim(p_description),p_grid_y,p_grid_x)
  on conflict (code_hash) do nothing returning * into incident;
  if not found then
    select * into incident from chira_report_private.incidents where code_hash=p_code_hash;
    if incident.request_hash is distinct from p_request_hash then return '{"error":"retry_conflict"}'::jsonb; end if;
  else
    if p_photo is not null then
      if substring(p_photo from 1 for 3)<>decode('ffd8ff','hex') then raise exception 'invalid evidence'; end if;
      insert into chira_report_private.photos values(incident.id,p_photo);
    end if;
    insert into chira_report_private.events(incident_id,status) values(incident.id,'recibido');
  end if;
  return jsonb_build_object('status',incident.status,'created_at',incident.created_at);
end $$;

create function public.chira_report_track(p_hash text) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('status',i.status,'district',i.district,'category',i.category,
    'history',(select coalesce(jsonb_agg(jsonb_build_object('status',e.status,'at',e.created_at) order by e.id),'[]')
      from chira_report_private.events e where e.incident_id=i.id))
  from chira_report_private.incidents i
  where i.code_hash=p_hash and (select intake_enabled from chira_report_private.settings where singleton)
$$;

create function chira_report_private.membership(p_actor uuid,p_district integer) returns uuid
language sql stable security invoker set search_path = ''
as $$
  select e.id from chira_report_private.entity_members m
  join chira_report_private.entities e on e.id=m.entity_id and e.active
  join chira_report_private.entity_scope s on s.entity_id=e.id and s.district=p_district
  where m.user_id=p_actor
$$;

create function public.chira_report_queue(p_actor uuid,p_before timestamptz default null,
  p_before_id uuid default null,p_status text default null) returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare moderator boolean := exists(select 1 from chira_report_private.moderators where user_id=p_actor);
begin
  if not (select intake_enabled from chira_report_private.settings where singleton) then
    return '{"error":"disabled"}'::jsonb;
  end if;
  if not moderator and not exists(
    select 1 from chira_report_private.entity_members m join chira_report_private.entities e on e.id=m.entity_id and e.active
    where m.user_id=p_actor
  ) then return '{"error":"forbidden"}'::jsonb; end if;
  return jsonb_build_object('moderator',moderator,'incidents',(
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',i.id,'district',i.district,'category',i.category,'status',i.status,'created_at',i.created_at,
      'description',case when moderator or i.entity_id=i.scoped_entity then i.description end,
      'area',case when i.grid_y is not null and (moderator or i.entity_id=i.scoped_entity)
        then jsonb_build_array(i.grid_y,i.grid_x) end,
      'evidence', (moderator or coalesce(i.entity_id=i.scoped_entity,false)) and
        exists(select 1 from chira_report_private.photos f where f.incident_id=i.id),
      'assigned',coalesce(i.entity_id=i.scoped_entity,false),
      'can_accept',i.scoped_entity is not null and i.status='validado',
      'duplicate_of',case when moderator then i.duplicate_of end,
      'history',case when moderator or i.entity_id=i.scoped_entity then (
        select coalesce(jsonb_agg(jsonb_build_object('status',e.status,'at',e.created_at,
          'reference',e.reference) order by e.id),'[]')
        from chira_report_private.events e where e.incident_id=i.id
      ) end,
      'candidates',case when moderator then (
        select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'status',c.status,'at',c.created_at)
          order by c.created_at desc,c.id),'[]')
        from (
          select d.id,d.status,d.created_at from chira_report_private.incidents d
          where d.id<>i.id and d.district=i.district and d.category=i.category
            and (d.created_at,d.id)<(i.created_at,i.id) and d.created_at>=i.created_at-interval '7 days'
            and d.status not in ('rechazado','archivado')
            and ((i.grid_y,i.grid_x)=(d.grid_y,d.grid_x) or
              lower(regexp_replace(btrim(i.description),'[[:space:]]+',' ','g')) =
              lower(regexp_replace(btrim(d.description),'[[:space:]]+',' ','g')))
          order by d.created_at desc,d.id limit 5
        ) c
      ) end
    ) order by i.created_at desc,i.id desc),'[]')
    from (
      select r.*, access.scoped_entity
      from chira_report_private.incidents r
      cross join lateral (select chira_report_private.membership(p_actor,r.district) as scoped_entity) access
      where (moderator or (access.scoped_entity is not null and
        (r.entity_id=access.scoped_entity or (r.entity_id is null and r.status='validado'))))
        and (p_status is null or r.status=p_status)
        and (p_before is null or (r.created_at,r.id)<(p_before,p_before_id))
      order by r.created_at desc,r.id desc limit 25
    ) i
  ));
end $$;

create function public.chira_report_transition(p_actor uuid,p_incident uuid,p_expected text,
  p_next text,p_reference text,p_duplicate uuid default null)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare incident chira_report_private.incidents%rowtype;
  moderator boolean := exists(select 1 from chira_report_private.moderators where user_id=p_actor);
  assigned uuid;
  scoped uuid;
  note text := nullif(btrim(p_reference),'');
begin
  if not (select intake_enabled from chira_report_private.settings where singleton) then
    return '{"error":"disabled"}'::jsonb;
  end if;
  if p_actor is null or p_expected is null or p_next is null or length(note)>320 then return '{"error":"invalid"}'::jsonb; end if;
  select * into incident from chira_report_private.incidents where id=p_incident for update;
  if not found then return '{"error":"forbidden"}'::jsonb; end if;
  scoped := chira_report_private.membership(p_actor,incident.district);
  if not moderator and not (scoped is not null and
      (incident.entity_id is not distinct from scoped or incident.status='validado')) then
    return '{"error":"forbidden"}'::jsonb;
  end if;
  if incident.status<>p_expected then return '{"error":"conflict"}'::jsonb; end if;
  assigned := incident.entity_id;

  if p_next in ('derivado','en_atencion','solucionado') then
    if scoped is null or length(coalesce(note,''))<8 or p_duplicate is not null then
      return '{"error":"confirmation_required"}'::jsonb;
    end if;
    if incident.status='validado' and p_next='derivado' and assigned is null then
      assigned := scoped;
    elsif assigned is distinct from scoped or not (
       (incident.status='derivado' and p_next='en_atencion') or
       (incident.status='en_atencion' and p_next='solucionado')) then
      return '{"error":"transition"}'::jsonb;
    end if;
  else
    if not moderator then return '{"error":"forbidden"}'::jsonb; end if;
    if not ((incident.status='recibido' and p_next='pendiente') or
      (incident.status='pendiente' and p_next in ('validado','rechazado','archivado')) or
      (incident.status in ('validado','solucionado') and p_next='archivado')) then
      return '{"error":"transition"}'::jsonb;
    end if;
    if p_next in ('archivado','rechazado') and length(coalesce(note,''))<8 then
      return '{"error":"reason_required"}'::jsonb;
    end if;
    if p_duplicate is not null and (p_next<>'archivado' or not exists(
      select 1 from chira_report_private.incidents d where d.id=p_duplicate and d.category=incident.category
        and d.district=incident.district and (d.created_at,d.id)<(incident.created_at,incident.id)
        and d.created_at>=incident.created_at-interval '7 days'
        and d.status not in ('rechazado','archivado')
        and ((incident.grid_y,incident.grid_x)=(d.grid_y,d.grid_x) or
          lower(regexp_replace(btrim(incident.description),'[[:space:]]+',' ','g')) =
          lower(regexp_replace(btrim(d.description),'[[:space:]]+',' ','g')))
    )) then return '{"error":"invalid_duplicate"}'::jsonb; end if;
  end if;

  update chira_report_private.incidents set status=p_next,entity_id=assigned,
    duplicate_of=coalesce(p_duplicate,incident.duplicate_of),updated_at=clock_timestamp() where id=p_incident;
  insert into chira_report_private.events(incident_id,previous,status,actor_id,entity_id,reference)
  values(p_incident,incident.status,p_next,p_actor,
    case when p_next in ('derivado','en_atencion','solucionado') then assigned end,note);
  return jsonb_build_object('status',p_next);
end $$;

create function public.chira_report_photo(p_actor uuid,p_incident uuid) returns text
language plpgsql security invoker set search_path = ''
as $$
declare image text;
begin
  if not (select intake_enabled from chira_report_private.settings where singleton) then return null; end if;
  select encode(f.jpeg,'base64') into image
  from chira_report_private.photos f join chira_report_private.incidents r on r.id=f.incident_id
  where f.incident_id=p_incident and (exists(select 1 from chira_report_private.moderators where user_id=p_actor)
    or r.entity_id=chira_report_private.membership(p_actor,r.district));
  if image is not null then
    insert into chira_report_private.evidence_access(incident_id,actor_id) values(p_incident,p_actor);
  end if;
  return image;
end $$;

-- A sealed, completed month. Only the database owner can create a snapshot.
create function chira_report_private.seal_month(p_month date) returns boolean
language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user not in ('postgres','supabase_admin') or
      not (select stats_enabled from chira_report_private.settings where singleton) or
      p_month is null or p_month<>date_trunc('month',p_month)::date or
      p_month>=date_trunc('month',now() at time zone 'America/Lima')::date then return false; end if;
  insert into chira_report_private.snapshots(period,cells) values (p_month,(
    select coalesce(jsonb_agg(jsonb_build_object('district',district,'category',category,'count',n)
      order by district,category),'[]')
    from (
      select i.district,i.category,count(*) n from chira_report_private.incidents i
      where i.created_at>=(p_month::timestamp at time zone 'America/Lima')
        and i.created_at<((p_month+interval '1 month') at time zone 'America/Lima')
        and i.duplicate_of is null
        and (i.status in ('validado','derivado','en_atencion','solucionado') or
          (i.status='archivado' and exists(select 1 from chira_report_private.events e
           where e.incident_id=i.id and e.status='solucionado')))
      group by i.district,i.category having count(*)>=5
    ) cells
  )) on conflict (period) do nothing;
  return found;
end $$;

create function public.chira_report_statistics() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('month',s.period,'cells',s.cells) order by s.period desc),'[]')
  from (select period,cells from chira_report_private.snapshots
    where (select stats_enabled from chira_report_private.settings where singleton)
    order by period desc limit 12) s
$$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='public' and left(p.proname,13)='chira_report_') or n.nspname='chira_report_private'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role',fn);
    if fn::text not like '%seal_month%' then execute format('grant execute on function %s to service_role',fn); end if;
  end loop;
end $$;
commit;
