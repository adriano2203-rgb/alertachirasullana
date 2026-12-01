begin;
create schema chira_connect_private;
revoke all on schema chira_connect_private from public,anon,authenticated,service_role;

create table chira_connect_private.settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into chira_connect_private.settings default values;

create table chira_connect_private.general_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table chira_connect_private.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(btrim(name)) between 3 and 120),
  kind text not null check(kind in ('municipal','salud','educacion','investigacion','plataforma')),
  districts integer[] not null check(cardinality(districts) between 1 and 8 and
    districts <@ array[200601,200602,200603,200604,200605,200606,200607,200608] and array_position(districts,null) is null),
  report_entity uuid unique references chira_report_private.entities(id),
  active boolean not null default false,
  check(report_entity is null or kind in ('municipal','salud'))
);
create unique index connect_org_name on chira_connect_private.organizations(lower(name));
create table chira_connect_private.members (
  org_id uuid references chira_connect_private.organizations(id),
  user_id uuid references auth.users(id) on delete cascade,
  role text not null check(role in ('ciudadano','moderador','representante_municipal','representante_sanitario',
    'representante_educativo','investigador','administrador_institucional')),
  districts integer[] not null check(cardinality(districts) between 1 and 8 and array_position(districts,null) is null),
  active boolean not null default true,
  primary key(org_id,user_id)
);
create index connect_member_user on chira_connect_private.members(user_id,org_id) where active;
create table chira_connect_private.records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references chira_connect_private.organizations(id),
  district integer not null check(district between 200601 and 200608),
  kind text not null check(kind in ('intervencion','campana','informe','comunicado','actividad')),
  title text not null check(char_length(btrim(title)) between 3 and 120),
  summary text not null check(char_length(btrim(summary)) between 1 and 1000),
  date date not null check(date between date '2000-01-01' and date '2100-12-31'),
  state text not null check(state in ('borrador','programado','completado','archivado')),
  incident_id uuid references chira_report_private.incidents(id),
  revision integer not null default 1,
  created_by uuid,
  changed_at timestamptz not null default now(),
  check(incident_id is null or kind='intervencion')
);
create index connect_assigned_incidents on chira_report_private.incidents(entity_id,district,status) where entity_id is not null;
create index connect_records_org on chira_connect_private.records(org_id,district,changed_at desc,id);
create table chira_connect_private.evidence (
  incident_id uuid primary key references chira_report_private.incidents(id),
  org_id uuid not null references chira_connect_private.organizations(id),
  district integer not null check(district between 200601 and 200608),
  reference text not null check(char_length(reference) between 8 and 120),
  official_url text check(char_length(official_url)<=500),
  at timestamptz not null default now()
);
create table chira_connect_private.audit (
  id bigint generated always as identity primary key,
  org_id uuid not null references chira_connect_private.organizations(id),
  district integer,
  actor uuid not null,
  action text not null,
  resource uuid not null,
  at timestamptz not null default now()
);
create index connect_audit_org on chira_connect_private.audit(org_id,at desc,id);

do $$
declare t text;
begin
  foreach t in array array['settings','general_admins','organizations','members','records','evidence','audit'] loop
    execute format('alter table chira_connect_private.%I enable row level security',t);
    execute format('revoke all on chira_connect_private.%I from public,anon,authenticated,service_role',t);
  end loop;
end $$;

create function chira_connect_private.actor() returns uuid
language sql stable set search_path='' as $$
  select u.id from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
    and not u.is_anonymous and (u.banned_until is null or u.banned_until<=now())
$$;
create function chira_connect_private.require_session() returns uuid
language plpgsql stable set search_path='' as $$
declare u uuid:=chira_connect_private.actor();
begin
  if not (select enabled from chira_connect_private.settings where singleton) or
    u is null or auth.jwt()->>'aal' is distinct from 'aal2' then
    raise exception 'Acceso institucional no autorizado' using errcode='42501';
  end if;
  return u;
end $$;
create function chira_connect_private.general(u uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from chira_connect_private.general_admins a where a.user_id=u)
$$;
create function chira_connect_private.scope(p_org uuid,u uuid)
returns table(member_role text,territory integer[]) language sql stable set search_path='' as $$
  select m.role,array(select unnest(m.districts) intersect select unnest(o.districts))
  from chira_connect_private.members m join chira_connect_private.organizations o on o.id=m.org_id
  where m.org_id=p_org and m.user_id=u and m.active and o.active
$$;
create function chira_connect_private.valid_role(r text,k text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(r in ('ciudadano','administrador_institucional','investigador') or
    (r='moderador' and k='plataforma') or (r='representante_municipal' and k='municipal') or
    (r='representante_sanitario' and k='salud') or (r='representante_educativo' and k='educacion'),false)
$$;
create function chira_connect_private.kinds(r text,k text) returns text[]
language sql immutable set search_path='' as $$
  select case
    when r in ('ciudadano','investigador','moderador') or r is null then '{}'::text[]
    when k='municipal' then array['intervencion','campana','informe']
    when k='salud' then array['campana','comunicado','informe']
    when k='educacion' then array['campana','actividad','informe']
    else array['informe']
  end
$$;
create function chira_connect_private.report_right(p_org uuid,u uuid,r text,d integer,i chira_report_private.incidents)
returns boolean language sql stable set search_path='' as $$
  select coalesce(d=i.district and (
    (r='moderador' and exists(select 1 from chira_report_private.moderators m where m.user_id=u))
    or (r in ('representante_municipal','representante_sanitario','administrador_institucional') and exists(
      select 1 from chira_connect_private.organizations o where o.id=p_org and o.report_entity is not null
        and o.report_entity=chira_report_private.membership(u,d)
        and (i.entity_id=o.report_entity or (i.entity_id is null and i.status='validado'))
    ))
  ),false)
$$;

create function public.chira_connect_context() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=chira_connect_private.actor();
  admin boolean:=chira_connect_private.general(u);
begin
  if not (select enabled from chira_connect_private.settings where singleton) then
    return jsonb_build_object('access','disabled');
  end if;
  if u is null or (not admin and not exists(
    select 1 from chira_connect_private.members m join chira_connect_private.organizations o on o.id=m.org_id
    where m.user_id=u and m.active and o.active and m.role<>'ciudadano' and m.districts&&o.districts
  )) then return jsonb_build_object('access','citizen'); end if;
  if auth.jwt()->>'aal' is distinct from 'aal2' then return jsonb_build_object('access','mfa'); end if;
  return jsonb_build_object('access','staff','general',admin,'organizations',coalesce((
    select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'kind',o.kind,'districts',case when admin then o.districts else
      array(select unnest(m.districts) intersect select unnest(o.districts)) end,'active',o.active,
      'role',m.role) order by o.name,o.id)
    from chira_connect_private.organizations o
    left join chira_connect_private.members m on m.org_id=o.id and m.user_id=u and m.active and o.active and m.districts&&o.districts
    where admin or (m.role is not null and m.role<>'ciudadano')
  ),'[]'));
end $$;

create function public.chira_connect_workspace(p_org uuid,p_district integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=chira_connect_private.require_session();
  admin boolean:=chira_connect_private.general(u);
  o chira_connect_private.organizations%rowtype;
  r text; districts integer[]; manage_districts integer[]; allowed text[]; reporting boolean;
  records jsonb:='[]'; jobs jsonb:='[]'; indicators jsonb:='[]'; team jsonb:='[]'; changes jsonb:='[]';
begin
  select * into o from chira_connect_private.organizations where id=p_org;
  select s.member_role,s.territory into r,districts from chira_connect_private.scope(p_org,u) s;
  if o.id is null or (not admin and (r is null or r='ciudadano' or cardinality(districts)=0)) then
    raise exception 'Organización no autorizada' using errcode='42501';
  end if;
  if r='ciudadano' then r:=null; districts:='{}'; end if;
  districts:=coalesce(districts,'{}');
  if p_district is not null and not p_district=any(districts) then
    raise exception 'Distrito no autorizado' using errcode='42501';
  end if;
  allowed:=chira_connect_private.kinds(r,o.kind);
  manage_districts:=case when admin then o.districts when r='administrador_institucional' then districts else '{}' end;
  reporting:=coalesce((select intake_enabled from chira_report_private.settings where singleton),false) and (
    (r='moderador' and exists(select 1 from chira_report_private.moderators m where m.user_id=u))
    or (r in ('representante_municipal','representante_sanitario','administrador_institucional') and exists(
      select 1 from chira_report_private.entity_members em join chira_report_private.entities e on e.id=em.entity_id and e.active
      where em.user_id=u and em.entity_id=o.report_entity
    )));
  if cardinality(allowed)>0 then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.changed_at desc,q.id),'[]') into records from (
      select id,district,kind,title,summary,date,state,incident_id,revision,changed_at from chira_connect_private.records
      where org_id=p_org and district=any(districts) and (p_district is null or district=p_district) and kind=any(allowed)
        and (incident_id is null or (reporting and exists(select 1 from chira_report_private.incidents i
          where i.id=incident_id and i.entity_id is not null
            and chira_connect_private.report_right(p_org,u,r,records.district,i))))
      order by changed_at desc,id limit 50
    ) q;
  end if;
  if reporting then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.updated_at desc,q.id),'[]') into jobs from (
      select i.id,i.district,i.category,i.status,i.updated_at,(i.entity_id is not null) assigned,
        (select jsonb_build_object('reference',e.reference,'official_url',e.official_url,'at',e.at)
         from chira_connect_private.evidence e where e.incident_id=i.id and e.org_id=p_org) evidence
      from chira_report_private.incidents i where i.district=any(districts) and (p_district is null or i.district=p_district)
        and chira_connect_private.report_right(p_org,u,r,i.district,i)
      order by i.updated_at desc,i.id limit 40
    ) q;
    if o.report_entity is not null then
      select coalesce(jsonb_agg(to_jsonb(q) order by q.district,q.state),'[]') into indicators from (
        select i.district,i.status state,count(*) total from chira_report_private.incidents i
        where i.entity_id=o.report_entity and i.district=any(districts) and (p_district is null or i.district=p_district)
          and chira_connect_private.report_right(p_org,u,r,i.district,i) group by i.district,i.status
      ) q;
    end if;
  end if;
  if r='investigador' and (select stats_enabled from chira_report_private.settings where singleton) then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.period desc,q.district,q.state),'[]') into indicators from (
      select s.period,(cell->>'district')::integer district,cell->>'category' state,(cell->>'count')::integer total
      from (select period,cells from chira_report_private.snapshots order by period desc limit 12) s
      cross join lateral jsonb_array_elements(s.cells) cell
      where (cell->>'district')::integer=any(districts) and (p_district is null or (cell->>'district')::integer=p_district)
        and (cell->>'count')::integer>=5
    ) q;
  end if;
  if cardinality(manage_districts)>0 then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.email,q.user_id),'[]') into team from (
      select m.user_id,m.role,m.districts,m.active,a.email from chira_connect_private.members m
      join auth.users a on a.id=m.user_id
      where m.org_id=p_org and m.districts<@manage_districts order by a.email,m.user_id limit 100
    ) q;
    select coalesce(jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc),'[]') into changes from (
      select id,action,district,at from chira_connect_private.audit
      where org_id=p_org and (admin or district=any(manage_districts) or actor=u) order by at desc,id desc limit 40
    ) q;
  end if;
  return jsonb_build_object('role',r,'districts',districts,'manageDistricts',manage_districts,'kinds',allowed,
    'reportsEnabled',coalesce(reporting,false),'records',records,'incidents',jobs,'indicators',indicators,'team',team,'audit',changes);
end $$;

create function public.chira_connect_record(p_org uuid,p_id uuid,p_revision integer,p_district integer,
  p_kind text,p_title text,p_summary text,p_date date,p_state text,p_incident uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=chira_connect_private.require_session();
  r text; scope integer[]; id uuid; saved chira_connect_private.records%rowtype;
begin
  select s.member_role,s.territory into r,scope from chira_connect_private.scope(p_org,u) s;
  if p_district is null or not coalesce(p_district=any(scope),false) or not coalesce(p_kind=any(
    chira_connect_private.kinds(r,(select kind from chira_connect_private.organizations where organizations.id=p_org))),false) then
    raise exception 'Recurso no autorizado' using errcode='42501';
  end if;
  if p_incident is not null and (p_kind<>'intervencion' or not exists(
    select 1 from chira_report_private.incidents i where i.id=p_incident and i.entity_id is not null
      and (select intake_enabled from chira_report_private.settings where singleton)
      and chira_connect_private.report_right(p_org,u,r,p_district,i)
  )) then raise exception 'Incidencia no autorizada' using errcode='42501'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 3 and 120 or p_summary is null or
    char_length(btrim(p_summary)) not between 1 and 1000 or p_date is null or
    p_date not between date '2000-01-01' and date '2100-12-31' or
    p_state is null or p_state not in ('borrador','programado','completado','archivado') then
    raise exception 'Revisa los datos del registro' using errcode='22023';
  end if;
  if p_id is null then
    if p_state not in ('borrador','programado') then raise exception 'Estado inicial inválido' using errcode='22023'; end if;
    insert into chira_connect_private.records(org_id,district,kind,title,summary,date,state,incident_id,created_by)
    values(p_org,p_district,p_kind,btrim(p_title),btrim(p_summary),p_date,p_state,p_incident,u) returning records.id into id;
  else
    select * into saved from chira_connect_private.records where records.id=p_id and org_id=p_org and district=any(scope) for update;
    if saved.id is null or saved.kind<>p_kind or saved.district<>p_district or saved.incident_id is distinct from p_incident then
      raise exception 'Recurso no autorizado' using errcode='42501';
    end if;
    if saved.revision is distinct from p_revision then raise exception 'El registro cambió. Actualiza el espacio.' using errcode='40001'; end if;
    if not ((saved.state='borrador' and p_state in ('borrador','programado','archivado')) or
      (saved.state='programado' and p_state in ('programado','completado','archivado')) or
      (saved.state='completado' and p_state='archivado')) then
      raise exception 'Transición no disponible' using errcode='22023';
    end if;
    update chira_connect_private.records set title=btrim(p_title),summary=btrim(p_summary),date=p_date,state=p_state,
      revision=revision+1,changed_at=clock_timestamp() where records.id=p_id returning records.id into id;
  end if;
  insert into chira_connect_private.audit(org_id,district,actor,action,resource)
    values (p_org,p_district,u,case when p_id is null then 'registro_creado' else 'registro_actualizado' end,id);
  return id;
end $$;

create function public.chira_connect_transition(p_org uuid,p_incident uuid,p_expected text,p_next text,
  p_reference text,p_attested boolean,p_url text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=chira_connect_private.require_session();
  r text; territory integer[]; i chira_report_private.incidents%rowtype; outcome jsonb;
  ref text:=nullif(btrim(p_reference),''); link text:=nullif(btrim(p_url),'');
begin
  select s.member_role,s.territory into r,territory from chira_connect_private.scope(p_org,u) s;
  if not (select intake_enabled from chira_report_private.settings where singleton) then
    raise exception 'Piloto de incidencias desactivado' using errcode='42501';
  end if;
  select * into i from chira_report_private.incidents where id=p_incident for update;
  if i.id is null or not coalesce(i.district=any(territory),false) or
    not chira_connect_private.report_right(p_org,u,r,i.district,i) or p_next is null or
    (r='moderador' and p_next in ('derivado','en_atencion','solucionado')) or
    (r<>'moderador' and p_next not in ('derivado','en_atencion','solucionado')) then
    raise exception 'Incidencia no autorizada' using errcode='42501';
  end if;
  if char_length(ref)>120 or (p_next in ('derivado','en_atencion','solucionado') and
    (p_attested is distinct from true or coalesce(char_length(ref),0)<8)) or
    (link is not null and (p_next<>'solucionado' or char_length(link)>500 or
    link !~ '^https://([a-z0-9-]+[.])*gob[.]pe(/[^[:space:]<>"\\]*)?$')) then
    raise exception 'Confirma el folio institucional y revisa el enlace' using errcode='22023';
  end if;
  outcome:=public.chira_report_transition(u,i.id,p_expected,p_next,ref);
  if outcome ? 'error' then return outcome; end if;
  if p_next='solucionado' then
    insert into chira_connect_private.evidence(incident_id,org_id,district,reference,official_url)
      values(i.id,p_org,i.district,ref,link);
  end if;
  insert into chira_connect_private.audit(org_id,district,actor,action,resource)
    values(p_org,i.district,u,'incidencia_'||p_next,i.id);
  return outcome;
end $$;

create function public.chira_connect_member(p_org uuid,p_email text,p_role text,p_districts integer[],p_active boolean)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=chira_connect_private.require_session();
  admin boolean:=chira_connect_private.general(u);
  o chira_connect_private.organizations%rowtype;
  target uuid; scope integer[]; actor_role text; prior chira_connect_private.members%rowtype;
begin
  select * into o from chira_connect_private.organizations where id=p_org for update;
  select s.member_role,s.territory into actor_role,scope from chira_connect_private.scope(p_org,u) s;
  if o.id is null or (not admin and actor_role is distinct from 'administrador_institucional') then
    raise exception 'Gestión de equipo no autorizada' using errcode='42501';
  end if;
  if admin then scope:=o.districts; end if;
  if p_active is null or p_email is null or char_length(btrim(p_email)) not between 3 and 254 or
    p_districts is null or cardinality(p_districts) not between 1 and 8 or array_position(p_districts,null) is not null
    or not p_districts<@scope or not chira_connect_private.valid_role(p_role,o.kind)
    or (not admin and p_role in ('administrador_institucional','moderador')) then
    raise exception 'Rol o territorio no autorizado' using errcode='42501';
  end if;
  select a.id into target from auth.users a where lower(a.email)=lower(btrim(p_email)) and
    a.email_confirmed_at is not null and not a.is_anonymous;
  if target is null or target=u then raise exception 'Selecciona otra cuenta confirmada' using errcode='22023'; end if;
  select * into prior from chira_connect_private.members m where m.org_id=p_org and m.user_id=target;
  if not admin and (prior.role in ('administrador_institucional','moderador') or not (prior.districts<@scope)) then
    raise exception 'Membresía no autorizada' using errcode='42501';
  end if;
  insert into chira_connect_private.members(org_id,user_id,role,districts,active)
  values(p_org,target,p_role,array(select distinct d from unnest(p_districts) d order by d),p_active)
  on conflict(org_id,user_id) do update set role=excluded.role,districts=excluded.districts,active=excluded.active;
  insert into chira_connect_private.audit(org_id,district,actor,action,resource)
    values(p_org,case when cardinality(p_districts)=1 then p_districts[1] end,u,
      case when p_active then 'membresia_actualizada' else 'membresia_revocada' end,target);
end $$;

create function public.chira_connect_organization(p_org uuid,p_name text,p_kind text,p_districts integer[],p_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=chira_connect_private.require_session(); saved_id uuid;
begin
  if not chira_connect_private.general(u) then raise exception 'Administración general requerida' using errcode='42501'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 3 and 120 or p_active is null then
    raise exception 'Revisa el nombre y el acceso' using errcode='22023';
  end if;
  if p_org is null then
    if p_kind is null or p_kind not in ('municipal','salud','educacion','investigacion','plataforma') or
      p_districts is null or cardinality(p_districts) not between 1 and 8 or array_position(p_districts,null) is not null
      or not p_districts<@array[200601,200602,200603,200604,200605,200606,200607,200608] then
      raise exception 'Revisa el tipo y el alcance territorial' using errcode='22023';
    end if;
    insert into chira_connect_private.organizations(name,kind,districts,active)
    values(btrim(p_name),p_kind,array(select distinct d from unnest(p_districts) d order by d),p_active) returning id into saved_id;
  else
    update chira_connect_private.organizations set name=btrim(p_name),active=p_active where id=p_org returning id into saved_id;
    if saved_id is null then raise exception 'Organización no disponible' using errcode='22023'; end if;
  end if;
  insert into chira_connect_private.audit(org_id,actor,action,resource) values(saved_id,u,'organizacion_actualizada',saved_id);
  return saved_id;
end $$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname='chira_connect_private' or (n.nspname='public' and p.proname like 'chira_connect_%')
  loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',fn);
  end loop;
end $$;
grant execute on function public.chira_connect_context(),public.chira_connect_workspace(uuid,integer),
  public.chira_connect_record(uuid,uuid,integer,integer,text,text,text,date,text,uuid),
  public.chira_connect_transition(uuid,uuid,text,text,text,boolean,text),
  public.chira_connect_member(uuid,text,text,integer[],boolean),
  public.chira_connect_organization(uuid,text,text,integer[],boolean) to authenticated;
commit;
