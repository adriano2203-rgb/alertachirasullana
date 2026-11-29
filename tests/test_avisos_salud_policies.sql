-- Ejecutar con psql en una base vacía de pruebas.
\set ON_ERROR_STOP on
\ir test_colegios_policies.sql
\ir ../supabase/06-avisos-salud.sql

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
insert into public.avisos_salud
  (distrito,titulo,resumen,texto_claro,accion,organismo,fuente_url,fecha_fuente,vigente_hasta)
select distrito,titulo,'Resumen para verificar','Texto para Salud fácil','Lava y tapa los recipientes.',
       'MINSA','https://www.gob.pe/minsa',hoy-2,hoy+dias
from (values ('200601','Aviso vigente',5),('200602','Aviso vencido',-1)) as n(distrito,titulo,dias)
cross join (select (now() at time zone 'America/Lima')::date as hoy) as f;
do $$
begin
  if (select count(*) from public.avisos_salud where estado='borrador' and publicado_en is null)<>2 then
    raise exception 'El administrador no puede guardar o consultar borradores';
  end if;
  begin
    update public.avisos_salud set estado='publicado' where titulo='Aviso vencido';
    raise assert_failure;
  exception when invalid_parameter_value then null;
  end;
end $$;

set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$ begin
  if exists(select 1 from public.avisos_salud) then raise exception 'Borradores visibles sin sesión'; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
update public.avisos_salud set estado='publicado' where titulo='Aviso vigente';

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
  if (select count(*) from public.avisos_salud where publicado_en is not null)<>1 then
    raise exception 'El colegio debe ver únicamente el aviso público';
  end if;
  update public.avisos_salud set estado='retirado' where titulo='Aviso vigente';
  if found then raise exception 'Un colegio modificó el aviso publicado'; end if;
  begin
    insert into public.avisos_salud
      (distrito,titulo,resumen,texto_claro,accion,organismo,fuente_url,fecha_fuente,vigente_hasta)
    values ('200601','Nuevo aviso','Resumen de prueba','Versión para Salud fácil','Acción de prueba',
            'MINSA','https://www.gob.pe/minsa',current_date,current_date+1);
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$ begin
  if (select count(*) from public.avisos_salud where estado='publicado' and distrito='200601')<>1
     or exists(select 1 from public.avisos_salud where distrito='200602') then
    raise exception 'Acceso público al aviso vigente incorrecto';
  end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
update public.avisos_salud set estado='retirado' where titulo='Aviso vigente';

set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$ begin
  if exists(select 1 from public.avisos_salud) then raise exception 'El aviso retirado sigue visible'; end if;
end $$;
reset role;

select 'PASS: borradores privados, publicación vigente, acceso por rol y retiro' as resultado;
