-- Solo en PostgreSQL vacío de pruebas. Se usan identidades simuladas.
\set ON_ERROR_STOP on
\ir test_colegios_policies.sql
\ir ../supabase/05-zonas-comunitarias.sql
\ir ../supabase/05-zonas-comunitarias.sql

set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$
begin
  if exists(select 1 from public.zonas_publicadas()) then raise exception 'El mapa debe empezar vacío'; end if;
  begin
    perform public.zonas_enviar(gen_random_uuid(),-491::smallint,-8069::smallint,'dengue','recipientes');
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
do $$
begin
  begin
    perform public.zonas_enviar(gen_random_uuid(),-491::smallint,-8069::smallint,'dengue','recipientes');
    raise exception 'La instalación de zonas habilitó envíos antes de la activación';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
grant execute on function public.zonas_enviar(uuid,smallint,smallint,text,text) to authenticated;
set role authenticated;
select set_config('test.zone_id',public.zonas_enviar(
 '00000000-0000-4000-8000-000000000401',-491::smallint,-8069::smallint,'dengue','recipientes')::text,false);
select set_config('test.rejected_id',public.zonas_enviar(
 '00000000-0000-4000-8000-000000000402',-491::smallint,-8069::smallint,'leptospirosis','aniego')::text,false);
do $$
begin
  if public.zonas_enviar('00000000-0000-4000-8000-000000000401',-491::smallint,-8069::smallint,'dengue','recipientes')
     <> current_setting('test.zone_id')::uuid then raise exception 'El reintento duplicó la propuesta'; end if;
  if exists(select 1 from public.zonas_publicadas()) then raise exception 'Publicación de una fila pendiente'; end if;
  if (select count(*) from public.zonas_mis_propuestas() where estado='pendiente') <> 2 then raise exception 'Estado personal incorrecto'; end if;
  begin
    perform public.zonas_enviar(gen_random_uuid(),-530::smallint,-8100::smallint,'dengue','recipientes');
    raise assert_failure;
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.zonas_enviar(gen_random_uuid(),-491::smallint,-8069::smallint,'leptospirosis','recipientes');
    raise assert_failure;
  exception when invalid_parameter_value then null;
  end;
  begin
    update public.zonas_propuestas set estado='aprobada';
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.zonas_moderar(current_setting('test.zone_id')::uuid,'aprobada');
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$
begin
  if exists(select 1 from public.zonas_mis_propuestas()) then raise exception 'Propuestas ajenas visibles'; end if;
  begin
    perform public.zonas_cola('pendiente');
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
  if (select count(*) from public.zonas_cola('pendiente')) <> 2 then raise exception 'Cola incompleta'; end if;
  if not public.zonas_moderar(current_setting('test.zone_id')::uuid,'aprobada') then raise exception 'Aprobación fallida'; end if;
  if not public.zonas_moderar(current_setting('test.rejected_id')::uuid,'rechazada') then raise exception 'Rechazo fallido'; end if;
  if public.zonas_moderar(current_setting('test.rejected_id')::uuid,'aprobada') then raise exception 'Transición inválida'; end if;
end $$;

reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$
begin
  if (select count(*) from public.zonas_publicadas()) <> 1 then raise exception 'El mapa no refleja solo las aprobadas'; end if;
  if (select categoria from public.zonas_publicadas()) <> 'dengue' then raise exception 'Se publicó la propuesta rechazada'; end if;
  if exists(select 1 from public.zonas_publicadas() z
      where to_jsonb(z) ?| array['propietario','solicitud','motivo','revisada_por','id']) then
    raise exception 'Se expuso información interna'; end if;
  begin
    perform public.zonas_mis_propuestas();
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
  if not public.zonas_moderar(current_setting('test.zone_id')::uuid,'retirada') then raise exception 'Retiro fallido'; end if;
  if exists(select 1 from public.zonas_publicadas()) then raise exception 'Una propuesta retirada sigue visible'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
do $$
begin
  if public.zonas_borrar_mis_propuestas() <> 2 then raise exception 'Borrado propio incompleto'; end if;
  if exists(select 1 from public.zonas_mis_propuestas()) then raise exception 'Quedaron propuestas propias visibles'; end if;
end $$;

reset role;
select 'PASS: privacidad, idempotencia, rechazo, aprobación y retiro de zonas' as resultado;
