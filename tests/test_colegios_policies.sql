-- Solo para una base PostgreSQL vacía de pruebas. Simula las tablas y roles de Supabase.
\set ON_ERROR_STOP on
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text not null, name text not null, primary key(bucket_id,name));
create function storage.foldername(name text) returns text[] language sql immutable
as $$ select pieces[1:array_length(pieces,1)-1] from (select string_to_array(name,'/') pieces) a $$;
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
-- Una política amplia permite comprobar que la guardia restrictiva sigue aislando este bucket.
create policy otro_permiso on storage.objects for all to public using(true) with check(true);
\ir ../supabase/04-portal-colegios.sql
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('00000000-0000-4000-8000-000000000001','admin@ejemplo.invalid',now(),false),
 ('00000000-0000-4000-8000-000000000002','a@ejemplo.invalid',now(),false),
 ('00000000-0000-4000-8000-000000000003','b@ejemplo.invalid',now(),false),
 ('00000000-0000-4000-8000-000000000004','pendiente@ejemplo.invalid',null,false),
 ('00000000-0000-4000-8000-000000000005','anonimo@ejemplo.invalid',now(),true);
insert into public.colegio_administradores values ('00000000-0000-4000-8000-000000000001');

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.colegio_guardar(null,'Colegio A','a@ejemplo.invalid') as a \gset
select public.colegio_guardar(null,'Colegio B','b@ejemplo.invalid') as b \gset
select set_config('test.colegio_a',:'a',false);
select set_config('test.colegio_b',:'b',false);
do $$
begin
  if (select count(*) from public.colegio_padron())<>2 then raise exception 'Padrón incorrecto'; end if;
  begin
    perform public.colegio_guardar(null,'Colegio C','pendiente@ejemplo.invalid');
    raise assert_failure;
  exception when raise_exception then null;
  end;
  begin
    perform public.colegio_guardar(null,'Colegio D','a@ejemplo.invalid');
    raise assert_failure;
  exception when raise_exception then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
insert into storage.objects values ('colegios-evidencias', :'a'||'/foto-a.png');
do $$
begin
  if (select nombre from public.colegio_contexto())<>'Colegio A' then raise exception 'Contexto incorrecto'; end if;
  if exists(select 1 from public.colegio_padron()) then raise exception 'Padrón visible para colegio'; end if;
  begin
    perform public.colegio_cambiar_estado(current_setting('test.colegio_b')::uuid,false);
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects values ('colegios-evidencias', current_setting('test.colegio_b')||'/ajena.png');
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects values ('colegios-evidencias', current_setting('test.colegio_a')||'/subcarpeta/archivo.png');
    raise assert_failure;
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
insert into storage.objects values ('colegios-evidencias', :'b'||'/video-b.mp4');
do $$
begin
  if (select count(*) from storage.objects)<>1 then raise exception 'Acceso cruzado'; end if;
  delete from storage.objects where name=current_setting('test.colegio_a')||'/foto-a.png';
  if found then raise exception 'Borrado cruzado'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
  if (select count(*) from storage.objects)<>2 then raise exception 'Revisión admin incompleta'; end if;
end $$;
select public.colegio_cambiar_estado(:'b',false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$
begin
  if exists(select 1 from public.colegio_contexto()) or exists(select 1 from storage.objects) then
    raise exception 'Suspensión inefectiva';
  end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
do $$
begin
  if exists(select 1 from storage.objects) then raise exception 'Usuario anónimo de Auth con acceso'; end if;
end $$;
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$
begin
  if exists(select 1 from storage.objects) then raise exception 'Lectura sin sesión'; end if;
end $$;
reset role;

select 'PASS: colegios aislados, administrador, suspensión, bucket privado y acceso anónimo' as resultado;
