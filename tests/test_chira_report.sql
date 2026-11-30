-- Run only against a disposable database after applying the Chira Report migration.
\set ON_ERROR_STOP on
begin;

do $$
begin
  assert (select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid
    where n.nspname='chira_report_private' and c.relkind='r' and c.relrowsecurity)=11;
  assert not has_schema_privilege('anon','chira_report_private','USAGE');
  assert not has_schema_privilege('authenticated','chira_report_private','USAGE');
  assert not has_function_privilege('anon','public.chira_report_track(text)','EXECUTE');
  assert not has_function_privilege('authenticated','public.chira_report_queue(uuid,timestamptz,uuid,text)','EXECUTE');
  assert not has_function_privilege('authenticated','public.chira_report_statistics()','EXECUTE');
  assert not has_table_privilege('service_role','chira_report_private.events','UPDATE');
  assert not has_table_privilege('service_role','chira_report_private.events','DELETE');
  assert not has_table_privilege('service_role','chira_report_private.settings','UPDATE');
  assert public.chira_report_modes()='{"intake":false,"statistics":false}'::jsonb;
  assert public.chira_report_submit(repeat('a',64),repeat('b',64),200601,'residuos',
    'Registro controlado para verificar el módulo',null,null,null)->>'error'='disabled';
end $$;

insert into auth.users(id) values
  ('01000000-0000-0000-0000-000000000001'),('02000000-0000-0000-0000-000000000002'),
  ('03000000-0000-0000-0000-000000000003'),('04000000-0000-0000-0000-000000000004');
insert into chira_report_private.moderators values('01000000-0000-0000-0000-000000000001');
insert into chira_report_private.entities(id,label,active) values
  ('11000000-0000-0000-0000-000000000001','Entidad de prueba A',true),
  ('12000000-0000-0000-0000-000000000002','Entidad de prueba B',true);
insert into chira_report_private.entity_scope values
  ('11000000-0000-0000-0000-000000000001',200601),('12000000-0000-0000-0000-000000000002',200602);
insert into chira_report_private.entity_members values
  ('02000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000001'),
  ('03000000-0000-0000-0000-000000000003','12000000-0000-0000-0000-000000000002');
update chira_report_private.settings set intake_enabled=true;

set local role service_role;
do $$
declare
  moderator constant uuid:='01000000-0000-0000-0000-000000000001';
  assigned constant uuid:='02000000-0000-0000-0000-000000000002';
  other constant uuid:='03000000-0000-0000-0000-000000000003';
  stranger constant uuid:='04000000-0000-0000-0000-000000000004';
  first_id uuid; duplicate_id uuid; rejected_id uuid; row_id uuid; lookup jsonb; queue jsonb;
  proof bytea:=decode('ffd8ff'||repeat('00',65),'hex');
  test_case integer; group_category text;
begin
  for test_case in 1..5 loop assert public.chira_report_rate('submit',repeat('e',64)); end loop;
  assert not public.chira_report_rate('submit',repeat('e',64));
  assert public.chira_report_rate('track',repeat('e',64));
  assert public.chira_report_submit(repeat('a',64),repeat('b',64),200601,'residuos',
    'Residuos visibles junto al canal de la prueba',-245,-4034,proof)->>'status'='recibido';
  assert public.chira_report_submit(repeat('a',64),repeat('b',64),200601,'residuos',
    'Residuos visibles junto al canal de la prueba',-245,-4034,proof)->>'status'='recibido';
  assert (select count(*) from chira_report_private.incidents)=1;
  assert (select count(*) from chira_report_private.events)=1;
  assert public.chira_report_submit(repeat('a',64),repeat('c',64),200601,'residuos',
    'Cambios para comprobar el rechazo de reintento',-245,-4034,proof)->>'error'='retry_conflict';
  assert public.chira_report_submit(repeat('b',64),repeat('b',64),200601,'residuos',
    'Otro reporte cercano dentro de la cuadrícula',-245,-4034,null)->>'status'='recibido';
  assert public.chira_report_submit(repeat('c',64),repeat('b',64),200602,'residuos',
    'Caso de prueba para la salida de moderación',null,null,null)->>'status'='recibido';
  select id into first_id from chira_report_private.incidents where code_hash=repeat('a',64);
  select id into duplicate_id from chira_report_private.incidents where code_hash=repeat('b',64);
  select id into rejected_id from chira_report_private.incidents where code_hash=repeat('c',64);

  assert public.chira_report_queue(stranger)->>'error'='forbidden';
  assert public.chira_report_photo(assigned,first_id) is null;
  assert public.chira_report_photo(moderator,first_id) is not null;
  assert (select count(*) from chira_report_private.evidence_access)=1;
  queue:=public.chira_report_queue(moderator);
  assert exists(select 1 from jsonb_array_elements(queue->'incidents') row
    where row->>'id'=duplicate_id::text and row->'candidates'->0->>'id'=first_id::text);
  assert public.chira_report_transition(moderator,first_id,'recibido','validado',null,null)->>'error'='transition';
  assert public.chira_report_transition(moderator,first_id,'recibido','pendiente',null,null)->>'status'='pendiente';
  assert public.chira_report_transition(moderator,first_id,'recibido','pendiente',null,null)->>'error'='conflict';
  assert public.chira_report_transition(moderator,first_id,'pendiente','validado',null,null)->>'status'='validado';
  assert public.chira_report_queue(assigned)->'incidents'->0->'description'='null'::jsonb;
  assert public.chira_report_queue(other)->'incidents'='[]'::jsonb;
  assert public.chira_report_transition(moderator,first_id,'validado','derivado','referencia falsa',null)->>'error'='confirmation_required';
  assert public.chira_report_transition(other,first_id,'validado','derivado','Entidad de otro distrito',null)->>'error'='forbidden';
  assert public.chira_report_transition(assigned,first_id,'validado','derivado',' ',null)->>'error'='confirmation_required';
  assert public.chira_report_transition(assigned,first_id,'validado','derivado','Folio de prueba 01',null)->>'status'='derivado';
  assert public.chira_report_photo(other,first_id) is null;
  assert public.chira_report_photo(assigned,first_id) is not null;
  assert public.chira_report_transition(assigned,first_id,'derivado','solucionado','Folio fuera de secuencia',null)->>'error'='transition';
  assert public.chira_report_transition(assigned,first_id,'derivado','en_atencion','Folio de prueba 02',null)->>'status'='en_atencion';
  assert public.chira_report_transition(assigned,first_id,'en_atencion','solucionado','Folio de prueba 03',null)->>'status'='solucionado';
  assert public.chira_report_transition(moderator,duplicate_id,'recibido','pendiente',null,null)->>'status'='pendiente';
  assert public.chira_report_transition(moderator,duplicate_id,'pendiente','archivado','Duplicado revisado',rejected_id)->>'error'='invalid_duplicate';
  assert public.chira_report_transition(moderator,duplicate_id,'pendiente','archivado','Duplicado revisado',first_id)->>'status'='archivado';
  assert (select duplicate_of from chira_report_private.incidents where id=duplicate_id)=first_id;
  assert public.chira_report_transition(moderator,first_id,'solucionado','archivado','Cierre de prueba documentado',null)->>'status'='archivado';
  assert public.chira_report_transition(moderator,rejected_id,'recibido','pendiente',null,null)->>'status'='pendiente';
  assert public.chira_report_transition(moderator,rejected_id,'pendiente','rechazado','Demostración de motivo',null)->>'status'='rechazado';
  assert public.chira_report_track(repeat('f',64)) is null;
  lookup:=public.chira_report_track(repeat('a',64));
  assert lookup->>'status'='archivado' and jsonb_array_length(lookup->'history')=7;
  assert not (lookup ?| array['description','grid_y','grid_x','code_hash','id','entity_id','photo']);
  assert lookup::text not like '%Folio%' and lookup::text not like '%actualizado%';
  assert (select count(*) from chira_report_private.events where incident_id=first_id and entity_id is not null)=3;

  for test_case in 10..17 loop
    group_category:=case when test_case<=13 then 'residuos' else 'otro' end;
    assert public.chira_report_submit(lpad(test_case::text,64,'0'),repeat('b',64),200601,group_category,
      'Registro controlado de publicación estadística',null,null,null)->>'status'='recibido';
    select id into row_id from chira_report_private.incidents where code_hash=lpad(test_case::text,64,'0');
    assert public.chira_report_transition(moderator,row_id,'recibido','pendiente',null,null)->>'status'='pendiente';
    assert public.chira_report_transition(moderator,row_id,'pendiente','validado',null,null)->>'status'='validado';
  end loop;
  assert public.chira_report_statistics()='[]'::jsonb;
end $$;
reset role;

do $$
declare report_month date:=date_trunc('month',now() at time zone 'America/Lima')::date-interval '1 month';
begin
  assert not chira_report_private.seal_month(report_month);
  update chira_report_private.incidents set created_at=(report_month+3)::timestamp at time zone 'America/Lima';
  update chira_report_private.settings set stats_enabled=true;
  assert not chira_report_private.seal_month((report_month+interval '1 month')::date);
  assert chira_report_private.seal_month(report_month);
  assert not chira_report_private.seal_month(report_month);
end $$;
set local role service_role;
do $$
declare cells jsonb := public.chira_report_statistics()->0->'cells';
begin
  assert jsonb_array_length(cells)=1;
  assert cells->0->>'count'='5';
  assert cells->0->>'category'='residuos';
end $$;
rollback;
select 'PASS Chira Report: permisos, cuotas, estados, auditoría, privacidad y estadísticas selladas' as resultado;
