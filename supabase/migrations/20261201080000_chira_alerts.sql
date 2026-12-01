begin;

create schema chira_alerts_private;
revoke all on schema chira_alerts_private from public, anon, authenticated, service_role;

create table chira_alerts_private.events (
  id text primary key check (id ~ '^[a-z0-9:_-]{3,130}$'),
  category text not null check (category in ('weather','health','campaign','environment','education','report','reminder')),
  priority text not null check (priority in ('high','normal','low')),
  districts text[] not null check (districts <@ array['200601','200602','200603','200604','200605','200606','200607','200608']),
  starts_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > starts_at),
  withdrawn boolean not null default false,
  incident_id uuid references chira_report_private.incidents(id) on delete cascade,
  check ((category='report') = (incident_id is not null))
);
create index alerts_events_expiry on chira_alerts_private.events(expires_at);
create index alerts_events_incident on chira_alerts_private.events(incident_id) where incident_id is not null;

create table chira_alerts_private.options (
  user_id uuid primary key references auth.users(id) on delete cascade,
  categories text[] not null default '{}' check (categories <@ array['weather','health','campaign','environment','education','report','reminder']),
  district text not null default '' check (district='' or district ~ '^20060[1-8]$'),
  quiet_from time,
  quiet_to time,
  check ((quiet_from is null and quiet_to is null) or
    (quiet_from is not null and quiet_to is not null and quiet_from<>quiet_to))
);
create table chira_alerts_private.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 20 and 2048),
  p256dh text not null check (length(p256dh)=87),
  auth_key text not null check (length(auth_key)=22),
  expires_at timestamptz not null,
  subscribed_at timestamptz not null default now()
);
create index alerts_devices_actor on chira_alerts_private.devices(user_id);
create index alerts_devices_expires on chira_alerts_private.devices(expires_at);

create table chira_alerts_private.watches (
  user_id uuid references auth.users(id) on delete cascade,
  incident_id uuid references chira_report_private.incidents(id) on delete cascade,
  label uuid not null default gen_random_uuid(),
  added_at timestamptz not null default clock_timestamp(),
  primary key (user_id,incident_id), unique (user_id,label)
);
create table chira_alerts_private.receipts (
  user_id uuid references auth.users(id) on delete cascade,
  event_id text references chira_alerts_private.events(id) on delete cascade,
  primary key (user_id,event_id)
);
create table chira_alerts_private.deliveries (
  device_id uuid references chira_alerts_private.devices(id) on delete cascade,
  event_id text references chira_alerts_private.events(id) on delete cascade,
  state text not null check(state in ('queued','leased','accepted','failed')),
  attempts integer not null default 0 check(attempts between 0 and 3),
  next_at timestamptz not null default now(),
  leased_until timestamptz,
  lease uuid,
  result text check(result is null or result in ('accepted','temporary','invalid','rejected')),
  primary key(device_id,event_id)
);
create index alerts_deliveries_ready on chira_alerts_private.deliveries(next_at) where state in ('queued','leased');
create table chira_alerts_private.delivery_log (
  at timestamptz not null default now(),
  category text not null,
  result text not null
);
create index alerts_log_at on chira_alerts_private.delivery_log(at);
create table chira_alerts_private.quota (
  scope text not null,
  window_key bigint not null,
  used integer not null,
  primary key(scope,window_key)
);

-- All mutations and reads pass through narrow RPCs executable by the server role only.
do $$
declare relation text;
begin
  foreach relation in array array['events','options','devices','watches','receipts','deliveries','delivery_log','quota'] loop
    execute format('alter table chira_alerts_private.%I enable row level security',relation);
    execute format('revoke all on chira_alerts_private.%I from public, anon, authenticated, service_role',relation);
  end loop;
end $$;

create function public.chira_alerts_quota(p_actor uuid,p_action text) returns boolean
language plpgsql security definer set search_path='' as $$
declare bucket bigint:=floor(extract(epoch from now())/3600); bound integer; count_used integer;
begin
  if p_actor is null then return false; end if;
  bound:=case p_action when 'watch' then 8 when 'subscribe' then 12 when 'inbox' then 100 else 45 end;
  insert into chira_alerts_private.quota as q values(p_actor::text||':'||p_action,bucket,1)
  on conflict(scope,window_key) do update set used=q.used+1 where q.used<bound
  returning used into count_used;
  return found;
end $$;

create function public.chira_alerts_options(p_actor uuid,p_categories text[],p_district text,p_from time,p_to time)
returns void language sql security definer set search_path='' as $$
  insert into chira_alerts_private.options(user_id,categories,district,quiet_from,quiet_to)
  values(p_actor,p_categories,p_district,p_from,p_to)
  on conflict(user_id) do update set categories=excluded.categories,district=excluded.district,
    quiet_from=excluded.quiet_from,quiet_to=excluded.quiet_to
$$;

create function public.chira_alerts_device(p_actor uuid,p_endpoint text,p_key text,p_auth text,p_expiry timestamptz,p_remove boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_remove then
    delete from chira_alerts_private.devices where user_id=p_actor and endpoint=p_endpoint;
    return true;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(98841189);
  delete from chira_alerts_private.devices where expires_at<=now();
  if exists(select 1 from chira_alerts_private.devices where endpoint=p_endpoint and user_id<>p_actor) then return false; end if;
  if not exists(select 1 from chira_alerts_private.devices where endpoint=p_endpoint) and (
    (select count(*) from chira_alerts_private.devices where user_id=p_actor)>=3 or
    (select count(*) from chira_alerts_private.devices)>=500) then return false; end if;
  insert into chira_alerts_private.devices(user_id,endpoint,p256dh,auth_key,expires_at)
  values(p_actor,p_endpoint,p_key,p_auth,least(p_expiry,now()+interval '90 days'))
  on conflict(endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key,expires_at=excluded.expires_at
  where devices.user_id=p_actor;
  return found;
end $$;

create function public.chira_alerts_watch(p_actor uuid,p_hash text,p_remove uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  if p_remove is not null then
    delete from chira_alerts_private.watches where user_id=p_actor and label=p_remove;
    return true;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,9841));
  if not (select intake_enabled from chira_report_private.settings where singleton) then return false; end if;
  select id into target from chira_report_private.incidents where code_hash=p_hash;
  if target is null then return false; end if;
  if exists(select 1 from chira_alerts_private.watches where user_id=p_actor and incident_id=target) then return true; end if;
  if (select count(*) from chira_alerts_private.watches where user_id=p_actor)>=10 then return false; end if;
  insert into chira_alerts_private.watches(user_id,incident_id) values(p_actor,target);
  return true;
end $$;

create function chira_alerts_private.report_update() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.previous is not null and exists(select 1 from chira_alerts_private.watches where incident_id=new.incident_id) then
    insert into chira_alerts_private.events(id,category,priority,districts,starts_at,expires_at,incident_id)
    values('report:'||new.id,'report','normal','{}',new.created_at,new.created_at+interval '30 days',new.incident_id)
    on conflict(id) do nothing;
  end if;
  return new;
end $$;
create trigger chira_alerts_report_update after insert on chira_report_private.events
for each row execute function chira_alerts_private.report_update();

create function public.chira_alerts_inbox(p_actor uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'preferences',(select jsonb_build_object('categories',categories,'district',district,
      'quietFrom',to_char(quiet_from,'HH24:MI'),'quietTo',to_char(quiet_to,'HH24:MI'))
      from chira_alerts_private.options where user_id=p_actor),
    'watches',coalesce((select jsonb_agg(jsonb_build_object('id',w.label,'at',w.added_at) order by w.added_at)
      from chira_alerts_private.watches w where w.user_id=p_actor),'[]'),
    'events',coalesce((select jsonb_agg(e order by e.start desc) from (
      select e.id,'report' category,'normal' priority,'{}'::text[] districts,
        floor(extract(epoch from e.starts_at)*1000)::bigint start,
        floor(extract(epoch from e.expires_at)*1000)::bigint expires,
        'Actualización de una incidencia seguida' title,'Abre Chira Report con tu código para consultar el seguimiento.' summary,
        'Chira Report' publisher,null::text source,false official,(r.event_id is not null) read
      from chira_alerts_private.events e join chira_alerts_private.watches w
        on w.incident_id=e.incident_id and w.user_id=p_actor and w.added_at<=e.starts_at
      left join chira_alerts_private.receipts r on r.user_id=p_actor and r.event_id=e.id
      where e.expires_at>now() order by e.starts_at desc limit 60
    ) e),'[]'))
$$;

create function public.chira_alerts_read(p_actor uuid,p_events text[]) returns void
language sql security definer set search_path='' as $$
  insert into chira_alerts_private.receipts(user_id,event_id)
  select p_actor,e.id from chira_alerts_private.events e join chira_alerts_private.watches w
    on w.incident_id=e.incident_id and w.user_id=p_actor and w.added_at<=e.starts_at
  where e.id=any(p_events) and e.expires_at>now() on conflict do nothing
$$;

create function public.chira_alerts_ingest(p_events jsonb,p_scopes text[]) returns void
language sql security definer set search_path='' as $$
  update chira_alerts_private.events e set withdrawn=true
  where not e.withdrawn and e.category=any(p_scopes) and e.expires_at>now() and e.category<>'report'
    and not exists(select 1 from jsonb_array_elements(p_events) item where item->>'id'=e.id);
  insert into chira_alerts_private.events(id,category,priority,districts,starts_at,expires_at)
  select e.id,e.category,e.priority,e.districts,to_timestamp(e.start/1000.0),to_timestamp(e.expires/1000.0)
  from jsonb_to_recordset(p_events) e(id text,category text,priority text,districts text[],start bigint,expires bigint)
  where e.category=any(p_scopes) and e.category<>'report' and e.id like e.category||':%'
    and e.expires>e.start and e.expires<=e.start+31*86400000::bigint and e.expires>extract(epoch from now())*1000
  on conflict(id) do update set expires_at=excluded.expires_at,withdrawn=false where events.category=excluded.category
$$;

create function chira_alerts_private.matches(e chira_alerts_private.events,d chira_alerts_private.devices,
  p chira_alerts_private.options,t timestamptz) returns boolean
language sql stable set search_path='' as $$
  select d.expires_at>t and not e.withdrawn and e.expires_at>t and e.starts_at<=t and e.starts_at>=d.subscribed_at and
    e.category=any(p.categories) and (p.district='' or cardinality(e.districts)=0 or p.district=any(e.districts))
    and (e.incident_id is null or ((select intake_enabled from chira_report_private.settings where singleton)
      and exists(select 1 from chira_alerts_private.watches w
      where w.user_id=d.user_id and w.incident_id=e.incident_id and w.added_at<=e.starts_at)))
$$;

create function public.chira_alerts_claim(p_scopes text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_hour time:=(now() at time zone 'America/Lima')::time;
  bucket bigint:=floor(extract(epoch from now())/86400);
  global_used integer;
  picked record;
  result jsonb:='[]';
begin
  perform pg_catalog.pg_advisory_xact_lock(98841190);
  delete from chira_alerts_private.devices where expires_at<=now();
  delete from chira_alerts_private.events where expires_at<now()-interval '7 days';
  delete from chira_alerts_private.delivery_log where at<now()-interval '30 days';
  delete from chira_alerts_private.quota where (scope like 'push:%' and window_key<bucket-1)
    or (scope not like 'push:%' and window_key<bucket*24-48);
  update chira_alerts_private.deliveries set state='failed',lease=null,result='temporary'
    where state='leased' and leased_until<=now() and attempts=3;
  select coalesce((select used from chira_alerts_private.quota where scope='push:global' and window_key=bucket),0)
    into global_used;
  if global_used>=500 then return result; end if;
  insert into chira_alerts_private.deliveries(device_id,event_id,state)
    select d.id,e.id,'queued' from chira_alerts_private.events e
    cross join chira_alerts_private.devices d join chira_alerts_private.options p on p.user_id=d.user_id
    where (e.category='report' or e.category=any(p_scopes))
      and chira_alerts_private.matches(e,d,p,now()) and not exists(select 1 from chira_alerts_private.deliveries a
      where a.device_id=d.id and a.event_id=e.id)
    order by (e.priority='high') desc,e.starts_at,e.id,d.id limit 400
    on conflict do nothing;
  for picked in
    select q.device_id,q.event_id,d.endpoint,d.p256dh,d.auth_key,e.expires_at,q.attempts+1 attempts
    from chira_alerts_private.deliveries q
    join chira_alerts_private.devices d on d.id=q.device_id
    join chira_alerts_private.events e on e.id=q.event_id
    join chira_alerts_private.options p on p.user_id=d.user_id
    where q.state in ('queued','leased') and q.next_at<=now() and coalesce(q.leased_until<=now(),true)
    and q.attempts<3 and (e.category='report' or e.category=any(p_scopes))
    and chira_alerts_private.matches(e,d,p,now())
    and (p.quiet_from is null or not (case when p.quiet_from<p.quiet_to then
      current_hour>=p.quiet_from and current_hour<p.quiet_to else current_hour>=p.quiet_from or current_hour<p.quiet_to end))
    and coalesce((select used from chira_alerts_private.quota where scope='push:'||d.id and window_key=bucket),0)<4
    order by (e.priority='high') desc,q.next_at,q.event_id,d.id limit 30 for update of q
  loop
    continue when global_used>=500;
    insert into chira_alerts_private.quota as z values('push:'||picked.device_id,bucket,1)
      on conflict(scope,window_key) do update set used=z.used+1 where z.used<4;
    continue when not found;
    declare claim_id uuid:=gen_random_uuid(); begin
      update chira_alerts_private.deliveries set state='leased',lease=claim_id,
        leased_until=now()+interval '5 minutes', attempts=attempts+1
        where device_id=picked.device_id and event_id=picked.event_id;
      result:=result||jsonb_build_array(to_jsonb(picked)||jsonb_build_object('claim',claim_id));
      global_used:=global_used+1;
    end;
  end loop;
  insert into chira_alerts_private.quota values('push:global',bucket,global_used)
    on conflict(scope,window_key) do update set used=excluded.used;
  return result;
end $$;

create function public.chira_alerts_finish(p_claim uuid,p_result text,p_retry integer) returns void
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  insert into chira_alerts_private.delivery_log(category,result)
    select e.category,p_result from chira_alerts_private.deliveries d
    join chira_alerts_private.events e on e.id=d.event_id where d.lease=p_claim and d.state='leased';
  if p_result='invalid' then
    -- Keep the accounting until routine expiry, while immediately disabling this endpoint.
    select device_id into target from chira_alerts_private.deliveries where lease=p_claim and state='leased';
    update chira_alerts_private.devices set expires_at=now() where id=target;
  end if;
  update chira_alerts_private.deliveries
    set result=p_result,state=case when p_result='accepted' then 'accepted'
      when p_result='temporary' and attempts<3 then 'queued' else 'failed' end,
      next_at=now()+make_interval(secs=>greatest(60,least(p_retry,7200))),
      lease=null,leased_until=null
  where state='leased' and lease=p_claim;
end $$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'chira_alerts_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',fn);
    execute format('grant execute on function %s to service_role',fn);
  end loop;
end $$;
commit;
