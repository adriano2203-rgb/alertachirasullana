\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values
 ('00000000-0000-0000-0000-000000000021','academya@cuentas.alertachira.invalid',now(),'{"chira_account":"personal"}'),
 ('00000000-0000-0000-0000-000000000022','academyb@cuentas.alertachira.invalid',now(),'{"chira_account":"personal"}'),
 ('00000000-0000-0000-0000-000000000023','colegioa@example.invalid',now(),'{}'),
 ('00000000-0000-0000-0000-000000000024','colegiob@example.invalid',now(),'{}');
insert into public.colegios(id,nombre) values
 ('00000000-0000-0000-0000-000000000025','Colegio de prueba A'),('00000000-0000-0000-0000-000000000026','Colegio de prueba B');
insert into public.colegio_cuentas values
 ('00000000-0000-0000-0000-000000000023','00000000-0000-0000-0000-000000000025'),
 ('00000000-0000-0000-0000-000000000024','00000000-0000-0000-0000-000000000026');
insert into storage.objects(bucket_id,name) values
 ('colegios-evidencias','00000000-0000-0000-0000-000000000025/acta.pdf'),
 ('colegios-evidencias','00000000-0000-0000-0000-000000000026/otra.pdf');

do $$ begin
  if has_function_privilege('anon','public.academy_teacher_context()','execute') or
     has_schema_privilege('authenticated','chira_academy_private','usage') or
     has_table_privilege('authenticated','chira_academy_private.progress','select') or
     (select public from storage.buckets where id='colegios-evidencias') then raise exception 'acceso directo o anónimo'; end if;
end $$;
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000021","aal":"aal1"}';
do $$ begin
  if public.academy_teacher_context()->>'access' <> 'disabled' then raise exception 'academia habilitada por defecto'; end if;
  begin
    perform public.academy_progress_merge('00000000-0000-0000-0000-000000000021','{}');
    raise exception 'se permitió sincronizar sin habilitar';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
update chira_academy_private.settings set sync_enabled=true,school_enabled=true;
set local role authenticated;
do $$
declare a constant uuid:='00000000-0000-0000-0000-000000000021';
  b constant uuid:='00000000-0000-0000-0000-000000000022';
begin
  if public.academy_teacher_context()->>'access' <> 'forbidden' then raise exception 'estudiante obtuvo acceso docente'; end if;
  perform public.academy_progress_merge(a,'{"dengue":{"mask":3,"best":0}}');
  if public.academy_progress_merge(a,'{"dengue":{"mask":4,"best":0}}') <> '{"dengue":{"mask":7,"best":0}}' then
    raise exception 'fusión perdió actividades'; end if;
  perform public.academy_progress_merge(a,'{"dengue":{"mask":7,"best":3}}');
  if public.academy_progress_merge(a,'{"dengue":{"mask":7,"best":2}}') <> '{"dengue":{"mask":7,"best":3}}' then
    raise exception 'fusión sobrescribió la mayor nota'; end if;
  begin
    perform public.academy_progress_merge(a,'{"dengue":{"mask":7,"best":3,"nombre":"no se acepta"}}');
    raise exception 'se admitió formato inválido';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.academy_progress_merge(b,'{}');
    raise exception 'se admitió consultar otra cuenta';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000022","aal":"aal1"}';
do $$ begin
  if public.academy_progress_merge('00000000-0000-0000-0000-000000000022','{}') <> '{}' then
    raise exception 'avance cruzado entre estudiantes'; end if;
end $$;

set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000023","aal":"aal1"}';
do $$ begin
  if public.academy_teacher_context()->>'access'<>'mfa' then raise exception 'no se solicitó MFA'; end if;
  begin perform public.academy_school_missions(); raise exception 'lectura omite MFA';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000023","aal":"aal2"}';
do $$
declare item uuid; school_data jsonb;
begin
  if public.academy_teacher_context()->>'id'<>'00000000-0000-0000-0000-000000000025' then raise exception 'colegio incorrecto'; end if;
  if (select count(*) from storage.objects where bucket_id='colegios-evidencias')<>1 then raise exception 'aislamiento del bucket'; end if;
  begin perform public.academy_mission_save(null,null,'lavado','2026-12-01',4,4,true,'otra.pdf');
    raise exception 'vínculo cruzado a otro colegio';
  exception when insufficient_privilege then null; end;
  begin perform public.academy_mission_save(null,null,'lavado','2026-12-01',4,4,true,'../otra.pdf');
    raise exception 'referencia no válida';
  exception when insufficient_privilege then null; end;
  begin perform public.academy_mission_save(null,null,'lavado','2026-12-01',4,2,true,'acta.pdf');
    raise exception 'meta incompleta reconocida';
  exception when invalid_parameter_value then null; end;
  item:=public.academy_mission_save(null,null,'lavado','2026-12-01',4,2,false,'acta.pdf');
  perform public.academy_mission_save(item,1,'lavado','2026-12-01',4,4,true,'acta.pdf');
  begin perform public.academy_mission_save(item,1,'lavado','2026-12-01',4,4,true,null);
    raise exception 'cambio sobrescrito';
  exception when serialization_failure then null; end;
  begin perform public.academy_mission_save(null,null,'lavado','2026-12-01',4,4,true,'acta.pdf');
    raise exception 'misión duplicada';
  exception when unique_violation then null; end;
  school_data:=public.academy_school_missions();
  if school_data->>'recognized'<>'1' or school_data #>> '{missions,0,evidence}'<>'acta.pdf' or
     school_data #>> '{missions,0,revision}'<>'2' then raise exception 'misión no guardada correctamente'; end if;
  perform set_config('academy.fixture_mission',item::text,false);
end $$;

set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000024","aal":"aal2"}';
do $$ begin
  if public.academy_school_missions()->'missions'<>'[]' then raise exception 'lectura entre colegios'; end if;
  begin perform public.academy_mission_save(current_setting('academy.fixture_mission')::uuid,2,'lavado','2026-12-01',1,1,true,null);
    raise exception 'escritura entre colegios';
  exception when serialization_failure then null; end;
end $$;

reset role;
delete from storage.objects where name like '%/acta.pdf';
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000023","aal":"aal2"}';
do $$ begin
  if public.academy_school_missions() #>> '{missions,0,evidence}' is not null then raise exception 'evidencia borrada visible'; end if;
end $$;
rollback;
select 'PASS avance separado, MFA escolar, permisos, calendario, meta, archivo privado y edición concurrente' as academy;
