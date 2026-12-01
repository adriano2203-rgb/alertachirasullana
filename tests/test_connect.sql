begin;
insert into auth.users(id,email,email_confirmed_at)
select ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'connect-'||n||'@test.invalid',now()
from generate_series(1,10) n;
update auth.users set email_confirmed_at=null where email='connect-10@test.invalid';

insert into chira_report_private.entities(id,label,active) values
 ('00000000-0000-0000-1000-000000000001','Municipio en pruebas',true),
 ('00000000-0000-0000-1000-000000000002','Otro municipio en pruebas',true);
insert into chira_report_private.entity_scope(entity_id,district) values
 ('00000000-0000-0000-1000-000000000001',200601),('00000000-0000-0000-1000-000000000001',200602),
 ('00000000-0000-0000-1000-000000000002',200601);
insert into chira_report_private.entity_members(user_id,entity_id) values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-1000-000000000001');
insert into chira_report_private.moderators(user_id) values('00000000-0000-0000-0000-000000000006');
update chira_report_private.settings set intake_enabled=true,stats_enabled=true;
insert into chira_report_private.incidents(id,code_hash,request_hash,district,category,description,status,entity_id) values
 ('00000000-0000-0000-2000-000000000001',repeat('a',64),repeat('a',64),200601,'residuos','Domicilio sensible en pruebas','validado',null),
 ('00000000-0000-0000-2000-000000000002',repeat('b',64),repeat('b',64),200601,'desague','Otra organización en la misma zona','derivado','00000000-0000-0000-1000-000000000002'),
 ('00000000-0000-0000-2000-000000000003',repeat('c',64),repeat('c',64),200602,'inundacion','El operador no tiene este distrito','validado',null);
insert into chira_report_private.snapshots(period,cells) values('2026-10-01',
  '[{"district":200601,"category":"residuos","count":6},{"district":200602,"category":"desague","count":5},{"district":200601,"category":"inundacion","count":2}]');

insert into chira_connect_private.organizations(id,name,kind,districts,report_entity,active) values
 ('00000000-0000-0000-3000-000000000001','Municipio A','municipal',array[200601,200602],'00000000-0000-0000-1000-000000000001',true),
 ('00000000-0000-0000-3000-000000000002','Municipio B','municipal',array[200601],'00000000-0000-0000-1000-000000000002',true),
 ('00000000-0000-0000-3000-000000000003','Salud','salud',array[200601],null,true),
 ('00000000-0000-0000-3000-000000000004','Educación','educacion',array[200601],null,true),
 ('00000000-0000-0000-3000-000000000005','Investigación','investigacion',array[200601,200602],null,true),
 ('00000000-0000-0000-3000-000000000006','Moderación','plataforma',array[200602],null,true);
insert into chira_connect_private.members(org_id,user_id,role,districts) values
 ('00000000-0000-0000-3000-000000000001','00000000-0000-0000-0000-000000000001','representante_municipal',array[200601]),
 ('00000000-0000-0000-3000-000000000001','00000000-0000-0000-0000-000000000002','administrador_institucional',array[200601]),
 ('00000000-0000-0000-3000-000000000003','00000000-0000-0000-0000-000000000003','representante_sanitario',array[200601]),
 ('00000000-0000-0000-3000-000000000004','00000000-0000-0000-0000-000000000004','representante_educativo',array[200601]),
 ('00000000-0000-0000-3000-000000000005','00000000-0000-0000-0000-000000000005','investigador',array[200601]),
 ('00000000-0000-0000-3000-000000000006','00000000-0000-0000-0000-000000000006','moderador',array[200602]),
 ('00000000-0000-0000-3000-000000000001','00000000-0000-0000-0000-000000000008','investigador',array[200602]),
 ('00000000-0000-0000-3000-000000000001','00000000-0000-0000-0000-000000000009','ciudadano',array[200601]),
 ('00000000-0000-0000-3000-000000000001','00000000-0000-0000-0000-000000000010','representante_municipal',array[200601]);
insert into chira_connect_private.general_admins(user_id) values('00000000-0000-0000-0000-000000000007');

do $$
begin
  if has_schema_privilege('authenticated','chira_connect_private','usage')
    or has_function_privilege('anon','public.chira_connect_context()','execute')
    or has_function_privilege('authenticated','public.chira_report_queue(uuid,timestamptz,uuid,text)','execute') then
    raise exception 'Acceso directo concedido';
  end if;
end $$;
set local role authenticated;
do $$ begin
  if public.chira_connect_context()->>'access'<>'disabled' then raise exception 'Piloto habilitado por defecto'; end if;
end $$;
reset role;
update chira_connect_private.settings set enabled=true;
set local role authenticated;
do $$
declare org uuid:='00000000-0000-0000-3000-000000000001';
  wrong_org uuid:='00000000-0000-0000-3000-000000000002';
  resource uuid:='00000000-0000-0000-2000-000000000001';
  wrong_resource uuid:='00000000-0000-0000-2000-000000000002';
  entry uuid; w jsonb;
begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal1","user_metadata":{"role":"administrador_general"}}',true);
  if public.chira_connect_context()->>'access'<>'mfa' then raise exception 'MFA omitida'; end if;
  begin perform public.chira_connect_workspace(org); raise exception 'Lectura sin MFA'; exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","user_metadata":{"role":"administrador_general"}}',true);
  if (public.chira_connect_context()->>'general')::boolean then raise exception 'Metadatos autoeditables'; end if;
  w:=public.chira_connect_workspace(org);
  if jsonb_array_length(w->'incidents')<>1 or w->'incidents'->0->>'id'<>resource::text or
    w::text like '%Domicilio sensible%' or w::text like '%code_hash%' then raise exception 'Aislamiento de incidencias'; end if;
  begin perform public.chira_connect_workspace(wrong_org); raise exception 'Cruce de organizaciones'; exception when insufficient_privilege then null; end;
  begin perform public.chira_connect_workspace(org,200602); raise exception 'Cruce de distritos'; exception when insufficient_privilege then null; end;
  begin perform public.chira_connect_member(org,'connect-9@test.invalid','administrador_institucional',array[200601],true);
    raise exception 'Escalamiento'; exception when insufficient_privilege then null; end;
  begin perform public.chira_connect_transition(org,wrong_resource,'derivado','en_atencion','ACTA-002',true);
    raise exception 'Asignación ajena'; exception when insufficient_privilege then null; end;
  begin perform public.chira_connect_transition(org,resource,'validado','derivado','ACTA-002',false);
    raise exception 'Folio sin confirmación'; exception when invalid_parameter_value then null; end;

  if public.chira_connect_transition(org,resource,'validado','derivado','ACTA-002',true)->>'status'<>'derivado' or
     public.chira_connect_transition(org,resource,'derivado','en_atencion','ACTA-003',true)->>'status'<>'en_atencion'
  then raise exception 'Ciclo de vida'; end if;
  begin perform public.chira_connect_transition(org,resource,'en_atencion','solucionado','ACTA-004',true,'https://otra.invalid/');
    raise exception 'Evidencia externa'; exception when invalid_parameter_value then null; end;
  if public.chira_connect_transition(org,resource,'en_atencion','solucionado','ACTA-004',true,'https://www.gob.pe/ejemplo')->>'status'<>'solucionado'
    then raise exception 'Resolución institucional'; end if;
  w:=public.chira_connect_workspace(org);
  if w->'incidents'->0->'evidence'->>'reference'<>'ACTA-004' or (w->'indicators'->0->>'total')::integer<>1 then
    raise exception 'Evidencia o agregado institucional'; end if;
  entry:=public.chira_connect_record(org,null,null,200601,'intervencion','Recolección de residuos','Acta de trabajo',current_date,'borrador',resource);
  perform public.chira_connect_record(org,entry,1,200601,'intervencion','Recolección','Acta',current_date,'programado',resource);
  begin perform public.chira_connect_record(org,entry,1,200601,'intervencion','Recolección','Acta',current_date,'completado',resource);
    raise exception 'Actualización obsoleta'; exception when serialization_failure then null; end;

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","aal":"aal2"}',true);
  begin perform public.chira_connect_member(org,'connect-8@test.invalid','investigador',array[200601],true);
    raise exception 'Cambio fuera de territorio'; exception when insufficient_privilege then null; end;
  begin perform public.chira_connect_member(org,'connect-9@test.invalid','administrador_institucional',array[200601],true);
    raise exception 'Autodelegación de administrador'; exception when insufficient_privilege then null; end;
  perform public.chira_connect_member(org,'connect-9@test.invalid','investigador',array[200601],true);
  perform public.chira_connect_member(org,'connect-9@test.invalid','investigador',array[200601],false);
  perform public.chira_connect_member(org,'connect-1@test.invalid','representante_municipal',array[200601],false);
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","aal":"aal2"}',true);
  begin perform public.chira_connect_workspace(org); raise exception 'Revocación inefectiva'; exception when insufficient_privilege then null; end;
end $$;

do $$
declare w jsonb; created uuid;
  muni uuid:='00000000-0000-0000-3000-000000000001';
  health uuid:='00000000-0000-0000-3000-000000000003';
  school uuid:='00000000-0000-0000-3000-000000000004';
  research uuid:='00000000-0000-0000-3000-000000000005';
  moderation uuid:='00000000-0000-0000-3000-000000000006';
begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000003","aal":"aal2"}',true);
  perform public.chira_connect_record(health,null,null,200601,'comunicado','Aviso preventivo','Resumen agregado',current_date,'borrador');
  begin perform public.chira_connect_record(health,null,null,200601,'actividad','Educación no autorizada','Resumen',current_date,'borrador');
    raise exception 'Recurso sanitario incorrecto'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000004","aal":"aal2"}',true);
  perform public.chira_connect_record(school,null,null,200601,'actividad','Actividad escolar','Prevención',current_date,'programado');
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000005","aal":"aal2"}',true);
  w:=public.chira_connect_workspace(research);
  if jsonb_array_length(w->'indicators')<>1 or (w->'indicators'->0->>'total')::integer<>6
    or jsonb_array_length(w->'incidents')<>0 then raise exception 'Protección de agregados'; end if;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000006","aal":"aal2"}',true);
  if jsonb_array_length(public.chira_connect_workspace(moderation)->'incidents')<>1 then raise exception 'Moderador fuera de alcance'; end if;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000007","aal":"aal2"}',true);
  w:=public.chira_connect_workspace(muni);
  if jsonb_array_length(w->'records')<>0 or jsonb_array_length(w->'team')<2 then raise exception 'Permisos generales indebidos'; end if;
  created:=public.chira_connect_organization(null,'Laboratorio en pruebas','investigacion',array[200602],false);
  perform public.chira_connect_organization(created,'Laboratorio renombrado',null,null,true);
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000010","aal":"aal2"}',true);
  if public.chira_connect_context()->>'access'<>'citizen' then raise exception 'Correo sin confirmar'; end if;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000009","aal":"aal2"}',true);
  if public.chira_connect_context()->>'access'<>'citizen' then raise exception 'Ciudadano con acceso institucional'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from chira_connect_private.audit where action like 'incidencia_%')<>3 or
     (select count(*) from chira_report_private.events where incident_id='00000000-0000-0000-2000-000000000001')<>3 then
    raise exception 'Auditoría o transición duplicada';
  end if;
end $$;
rollback;
