begin;
insert into auth.users(id) values('aaaaaaaa-1111-2222-3333-444444444444'),('bbbbbbbb-1111-2222-3333-444444444444');
update chira_report_private.settings set intake_enabled=true;
insert into chira_report_private.incidents(id,code_hash,request_hash,district,category,description)
values ('cccccccc-1111-2222-3333-444444444444',repeat('c',64),repeat('d',64),200601,'desague','Contenido privado usado en la prueba SQL');

do $$
begin
  if has_function_privilege('anon','public.chira_alerts_inbox(uuid)','execute') or
     has_function_privilege('authenticated','public.chira_alerts_watch(uuid,text,uuid)','execute') or
     has_schema_privilege('authenticated','chira_alerts_private','usage') then
    raise exception 'acceso directo del navegador';
  end if;
end $$;

set local role service_role;
do $$
declare
  alice uuid:='aaaaaaaa-1111-2222-3333-444444444444';
  bob uuid:='bbbbbbbb-1111-2222-3333-444444444444';
  endpoint text:='https://fcm.googleapis.com/fcm/send/alice-fixture';
  local_clock time:=(now() at time zone 'America/Lima')::time;
  event jsonb;
  data jsonb;
  picked jsonb;
begin
  perform public.chira_alerts_options(alice,array['weather','report'],'200601',local_clock-interval '1 hour',local_clock+interval '1 hour');
  perform public.chira_alerts_options(bob,array['weather','report'],'200602',null,null);
  if not public.chira_alerts_device(alice,endpoint,'B'||repeat('a',86),repeat('b',22),now()+interval '1 month',false) then raise exception 'suscripcion'; end if;
  if public.chira_alerts_device(bob,endpoint,'B'||repeat('a',86),repeat('b',22),now()+interval '1 month',false) then raise exception 'apropiacion'; end if;
  perform public.chira_alerts_device(bob,endpoint,null,null,null,true);
  if not public.chira_alerts_watch(alice,repeat('c',64),null) or public.chira_alerts_watch(bob,repeat('d',64),null) then raise exception 'prueba de posesion'; end if;

  insert into chira_report_private.events(incident_id,previous,status,created_at,reference) values
    ('cccccccc-1111-2222-3333-444444444444','recibido','pendiente',clock_timestamp(),'Referencia privada');
  data:=public.chira_alerts_inbox(alice);
  if jsonb_array_length(data->'events')<>1 or (data->'events'->0)::text like '%Referencia privada%' then raise exception 'minimizacion'; end if;
  if jsonb_array_length(public.chira_alerts_inbox(bob)->'events')<>0 then raise exception 'aislamiento de bandeja'; end if;
  perform public.chira_alerts_read(bob,array[data->'events'->0->>'id']);
  if (public.chira_alerts_inbox(alice)->'events'->0->>'read')::boolean then raise exception 'lectura cruzada'; end if;
  perform public.chira_alerts_read(alice,array[data->'events'->0->>'id']);
  if not (public.chira_alerts_inbox(alice)->'events'->0->>'read')::boolean then raise exception 'lectura propia'; end if;
  perform public.chira_alerts_watch(bob,null,(data->'watches'->0->>'id')::uuid);
  if jsonb_array_length(public.chira_alerts_inbox(alice)->'watches')<>1 then raise exception 'revocacion cruzada'; end if;
  perform public.chira_alerts_watch(alice,null,(data->'watches'->0->>'id')::uuid);
  if jsonb_array_length(public.chira_alerts_inbox(alice)->'events')<>0 then raise exception 'revocacion de seguimiento'; end if;

  event:=jsonb_build_array(jsonb_build_object('id','weather:fixture','category','weather','priority','high',
    'districts',array['200601'],'start',floor(extract(epoch from now())*1000)+1000,
    'expires',floor(extract(epoch from now()+interval '1 hour')*1000)));
  perform public.chira_alerts_ingest(event,array['weather']);
  perform public.chira_alerts_ingest(event,array['weather']);
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'evento futuro'; end if;
  if jsonb_array_length(public.chira_alerts_claim(array['health']))<>0 then raise exception 'fuente ausente'; end if;
end $$;

reset role;
-- Give the fixed transaction clock deterministic inputs for the delivery state transitions.
update chira_alerts_private.events set starts_at=now()-interval '5 minutes' where id='weather:fixture';
update chira_alerts_private.devices set subscribed_at=now()-interval '1 day';
set local role service_role;
do $$
declare
  alice uuid:='aaaaaaaa-1111-2222-3333-444444444444';
  lease uuid;
  data jsonb;
begin
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'horario de silencio'; end if;
  perform public.chira_alerts_options(alice,array['weather'],'200601',null,null);
  perform public.chira_alerts_ingest('[]',array['weather']);
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'retiro de fuente'; end if;
  data:=jsonb_build_array(jsonb_build_object('id','weather:fixture','category','weather','priority','high','districts',array['200601'],
    'start',floor(extract(epoch from now()-interval '5 minutes')*1000),'expires',floor(extract(epoch from now()+interval '1 hour')*1000)));
  perform public.chira_alerts_ingest(data,array['weather']);
  data:=public.chira_alerts_claim(array['weather']);
  lease:=(data->0->>'claim')::uuid;
  if jsonb_array_length(data)<>1 or lease is null or (data->0->>'attempts')::integer<>1 then raise exception 'seleccion unica'; end if;
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'reserva concurrente'; end if;
  perform public.chira_alerts_finish(lease,'temporary',300);
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'reintento temprano'; end if;
end $$;
reset role;
update chira_alerts_private.deliveries set next_at=now()-interval '1 second';
set local role service_role;
do $$
declare data jsonb:=public.chira_alerts_claim(array['weather']);
begin
  if (data->0->>'attempts')::integer<>2 then raise exception 'reintento'; end if;
  perform public.chira_alerts_finish((data->0->>'claim')::uuid,'invalid',0);
  if jsonb_array_length(public.chira_alerts_claim(array['weather']))<>0 then raise exception 'limpieza de suscripcion invalida'; end if;
end $$;
reset role;
do $$ begin
  if exists(select 1 from chira_alerts_private.devices) or (select count(*) from chira_alerts_private.delivery_log)<>2 then
    raise exception 'limpieza o registro'; end if;
end $$;
rollback;
