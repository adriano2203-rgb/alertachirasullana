begin;
create schema chira_academy_private;
revoke all on schema chira_academy_private from public,anon,authenticated,service_role;

create table chira_academy_private.settings (
  singleton boolean primary key default true check(singleton),
  sync_enabled boolean not null default false,
  school_enabled boolean not null default false
);
insert into chira_academy_private.settings default values;

create table chira_academy_private.progress (
  user_id uuid references auth.users(id) on delete cascade,
  course text check(course in ('dengue','leptospirosis','criaderos','residuos','higiene','lluvias','informacion')),
  mask integer not null check(mask between 1 and 7),
  best integer not null check(best between 0 and 3 and (best=0 or mask=7)),
  primary key(user_id,course)
);
create table chira_academy_private.missions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.colegios(id) on delete cascade,
  mission text not null check(mission in ('patio-seguro','reciclaje','lavado','plan-lluvia')),
  day date not null check(day between date '2020-01-01' and date '2100-12-31'),
  goal integer not null check(goal between 1 and 1000),
  done integer not null default 0 check(done between 0 and 1000),
  reviewed boolean not null default false,
  evidence text check(length(evidence) between 1 and 180),
  revision integer not null default 1,
  unique(school_id,mission,day)
);
create index academy_missions_school_day on chira_academy_private.missions(school_id,day desc,id);

do $$
declare t text;
begin
  foreach t in array array['settings','progress','missions'] loop
    execute format('alter table chira_academy_private.%I enable row level security',t);
    execute format('revoke all on chira_academy_private.%I from public,anon,authenticated,service_role',t);
  end loop;
end $$;

create function public.academy_progress_merge(p_owner uuid,p_progress jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); pair record; mask_value integer; score integer;
begin
  if p_owner is distinct from actor or not coalesce((select sync_enabled from chira_academy_private.settings where singleton),false) or not exists(
    select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and not u.is_anonymous
      and (u.banned_until is null or u.banned_until<=now())
      and u.raw_app_meta_data->>'chira_account'='personal' and u.email like '%@cuentas.alertachira.invalid'
  ) then raise exception 'Sincronización no autorizada' using errcode='42501'; end if;
  if p_progress is null or jsonb_typeof(p_progress) is distinct from 'object' or octet_length(p_progress::text)>800 then
    raise exception 'Avance inválido' using errcode='22023';
  end if;
  for pair in select * from jsonb_each(p_progress) order by key loop
    if pair.key not in ('dengue','leptospirosis','criaderos','residuos','higiene','lluvias','informacion') or
      jsonb_typeof(pair.value) is distinct from 'object' or
      not coalesce(pair.value->>'mask' ~ '^[1-7]$' and pair.value->>'best' ~ '^[0-3]$',false) or
      jsonb_typeof(pair.value->'mask') is distinct from 'number' or jsonb_typeof(pair.value->'best') is distinct from 'number' or
      pair.value - 'mask' - 'best' <> '{}'::jsonb
    then raise exception 'Avance inválido' using errcode='22023'; end if;
    mask_value:=(pair.value->>'mask')::integer;
    score:=(pair.value->>'best')::integer;
    if score>0 and mask_value<>7 then raise exception 'Avance incompleto' using errcode='22023'; end if;
    insert into chira_academy_private.progress as p values(actor,pair.key,mask_value,score)
    on conflict(user_id,course) do update set mask=(p.mask|excluded.mask),best=greatest(p.best,excluded.best);
  end loop;
  return coalesce((select jsonb_object_agg(s.course,jsonb_build_object('mask',s.mask,'best',s.best))
    from chira_academy_private.progress s where s.user_id=actor),'{}');
end $$;

-- Reuse the school roster. Academy requires MFA even for a school account.
create function chira_academy_private.school() returns uuid
language sql stable set search_path='' as $$
  select c.colegio_id from public.colegio_contexto() c
  join auth.users u on u.id=auth.uid() and (u.banned_until is null or u.banned_until<=now())
  where c.rol='colegio'
$$;
create function chira_academy_private.require_school() returns uuid
language plpgsql stable set search_path='' as $$
declare school uuid:=chira_academy_private.school();
begin
  if not coalesce((select school_enabled from chira_academy_private.settings where singleton),false)
    or school is null or auth.jwt()->>'aal' is distinct from 'aal2' then
    raise exception 'Espacio docente no autorizado' using errcode='42501';
  end if;
  return school;
end $$;

create function public.academy_teacher_context() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare school uuid;
begin
  if not coalesce((select school_enabled from chira_academy_private.settings where singleton),false) then
    return jsonb_build_object('access','disabled');
  end if;
  school:=chira_academy_private.school();
  if school is null then return jsonb_build_object('access','forbidden'); end if;
  if auth.jwt()->>'aal' is distinct from 'aal2' then return jsonb_build_object('access','mfa'); end if;
  return jsonb_build_object('access','school','id',school,'name',(select nombre from public.colegios where id=school));
end $$;

create function public.academy_school_missions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare school uuid:=chira_academy_private.require_school();
begin
  return jsonb_build_object('missions',coalesce((
    select jsonb_agg(to_jsonb(q) order by day desc,id) from (
      select m.id,m.mission,m.day,m.goal,m.done,m.reviewed,m.revision,
        case when exists(select 1 from storage.objects o where o.bucket_id='colegios-evidencias'
          and o.name=school::text||'/'||m.evidence) then m.evidence end evidence
      from chira_academy_private.missions m where m.school_id=school order by day desc,id limit 100
    ) q
  ),'[]'),'recognized',(select count(*) from chira_academy_private.missions m
    where m.school_id=school and m.reviewed and m.done>=m.goal));
end $$;

create function public.academy_mission_save(p_id uuid,p_revision integer,p_mission text,p_day date,
  p_goal integer,p_done integer,p_reviewed boolean,p_evidence text) returns uuid
language plpgsql security definer set search_path='' as $$
declare school uuid:=chira_academy_private.require_school();
  evidence_name text:=nullif(btrim(p_evidence),'');
  saved uuid;
begin
  if p_mission is null or p_mission not in ('patio-seguro','reciclaje','lavado','plan-lluvia') or
    p_day is null or p_day not between date '2020-01-01' and date '2100-12-31' or
    not coalesce(p_goal between 1 and 1000 and p_done between 0 and 1000,false) or p_reviewed is null or
    (p_reviewed and p_done<p_goal) then
    raise exception 'Revisa la meta y el resultado colectivo' using errcode='22023';
  end if;
  if evidence_name is not null and (evidence_name !~ '^[A-Za-z0-9_][A-Za-z0-9._-]{0,170}[.](jpeg|jpg|png|webp|gif|mp4|webm|pdf|csv|xlsx)$' or
    not exists(select 1 from storage.objects o where o.bucket_id='colegios-evidencias'
      and o.name=school::text||'/'||evidence_name)) then
    raise exception 'Evidencia escolar no autorizada' using errcode='42501';
  end if;
  if p_id is null then
    perform pg_advisory_xact_lock(hashtextextended(school::text,87126));
    if (select count(*) from chira_academy_private.missions m where m.school_id=school)>=100 then
      raise exception 'Se alcanzó el límite de misiones activas' using errcode='22023';
    end if;
    insert into chira_academy_private.missions(school_id,mission,day,goal,done,reviewed,evidence)
    values(school,p_mission,p_day,p_goal,p_done,p_reviewed,evidence_name) returning id into saved;
  else
    update chira_academy_private.missions m set mission=p_mission,day=p_day,goal=p_goal,done=p_done,
      reviewed=p_reviewed,evidence=evidence_name,revision=revision+1
    where m.id=p_id and m.school_id=school and m.revision=p_revision returning id into saved;
    if saved is null then raise exception 'La misión cambió o no está disponible' using errcode='40001'; end if;
  end if;
  return saved;
end $$;
revoke all on function chira_academy_private.school(),chira_academy_private.require_school(),
  public.academy_progress_merge(uuid,jsonb),public.academy_teacher_context(),public.academy_school_missions(),
  public.academy_mission_save(uuid,integer,text,date,integer,integer,boolean,text)
  from public,anon,authenticated,service_role;
grant execute on function public.academy_progress_merge(uuid,jsonb),public.academy_teacher_context(),public.academy_school_missions(),
  public.academy_mission_save(uuid,integer,text,date,integer,integer,boolean,text) to authenticated;
commit;
