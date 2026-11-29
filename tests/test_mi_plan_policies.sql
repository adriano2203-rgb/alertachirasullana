-- Solo en una base vacía de pruebas.
\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
grant usage on schema auth to authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable
  as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
insert into auth.users values
 ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
\ir ../supabase/07-mi-plan.sql
\ir ../supabase/08-registro-personal.sql

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select set_config('request.jwt.claims','{"app_metadata":{"chira_account":"personal"}}',false);
insert into public.plan_prevencion(tarea,semana)
  values ('agua-tapada',date_trunc('week',now() at time zone 'America/Lima')::date);
insert into public.plan_prevencion(tarea,semana)
  values ('agua-tapada',date_trunc('week',now() at time zone 'America/Lima')::date)
  on conflict (usuario_id,tarea) do update set tarea=excluded.tarea,semana=excluded.semana;
do $$ begin
  if (select count(*) from public.plan_prevencion)<>1 then raise exception 'Avance propio incorrecto'; end if;
  begin
    perform public.registro_personal_reservar(repeat('1',64));
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.plan_prevencion(tarea,semana)
      values ('botas',date_trunc('week',now() at time zone 'America/Lima')::date+7);
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
  if exists(select 1 from public.plan_prevencion) then raise exception 'Datos ajenos visibles'; end if;
  delete from public.plan_prevencion where tarea='agua-tapada';
  if found then raise exception 'Borrado ajeno permitido'; end if;
  begin
    insert into public.plan_prevencion(usuario_id,tarea,semana)
      values ('00000000-0000-4000-8000-000000000001','botas',date_trunc('week',now() at time zone 'America/Lima')::date);
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.plan_prevencion(tarea,semana)
  values ('agua-tapada',date_trunc('week',now() at time zone 'America/Lima')::date);
select set_config('request.jwt.claims','{"is_anonymous":true,"app_metadata":{"chira_account":"personal"}}',false);
do $$ begin
  if exists(select 1 from public.plan_prevencion) then raise exception 'Datos visibles a usuario anónimo'; end if;
end $$;
select set_config('request.jwt.claims','{"user_metadata":{"chira_account":"personal"}}',false);
do $$ begin
  if exists(select 1 from public.plan_prevencion) then raise exception 'Metadatos editables habilitaron acceso'; end if;
end $$;
reset role;

set role anon;
do $$ begin
  begin
    perform 1 from public.plan_prevencion;
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role service_role;
do $$ begin
  for attempt in 1..8 loop
    if not public.registro_personal_reservar(repeat('1',64)) then raise exception 'Límite prematuro'; end if;
  end loop;
  if public.registro_personal_reservar(repeat('1',64)) then raise exception 'Límite sin efecto'; end if;
  if not public.registro_personal_reservar(repeat('2',64)) then raise exception 'Bloqueo cruzado'; end if;
end $$;
reset role;
select 'PASS: aislamiento personal y anónimo, permisos de registro y límite por origen' as resultado;
