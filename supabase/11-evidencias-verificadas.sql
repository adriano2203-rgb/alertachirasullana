begin;

create table if not exists public.colegio_reservas_evidencia (
  ruta text primary key,
  colegio_id uuid not null references public.colegios(id) on delete cascade,
  bytes integer not null check (bytes between 1 and 52428800),
  caduca timestamptz not null
);
create index if not exists colegio_reservas_evidencia_colegio on public.colegio_reservas_evidencia(colegio_id);

alter table public.colegio_reservas_evidencia enable row level security;
revoke all on public.colegio_reservas_evidencia from public,anon,authenticated;
grant select,insert,delete on public.colegio_reservas_evidencia to service_role;
grant select on public.colegios,public.colegio_cuentas to service_role;
grant select (id,email_confirmed_at,is_anonymous) on auth.users to service_role;
grant usage on schema auth,storage to service_role;
grant select (bucket_id,name,metadata) on storage.objects to service_role;

create or replace function public.colegio_reservar_evidencia(p_usuario uuid,p_archivo text,p_bytes integer)
returns text language plpgsql security invoker set search_path=''
as $$
declare
  escuela uuid;
  objetos bigint;
  ocupados bigint;
  reservados bigint;
  pendientes bigint;
  destino text;
begin
  if not coalesce(p_bytes between 1 and 52428800
    and p_archivo ~ '^[A-Za-z0-9_][A-Za-z0-9._-]{0,114}[.](jpeg|jpg|png|webp|gif|mp4|webm|pdf|csv|xlsx)$',false) then
    return 'invalid';
  end if;

  select c.id into escuela from public.colegios c
    join public.colegio_cuentas m on m.colegio_id=c.id
    join auth.users u on u.id=m.usuario_id
    where u.id=p_usuario and c.activo and u.email_confirmed_at is not null and not u.is_anonymous;
  if not found then return 'forbidden'; end if;

  perform pg_advisory_xact_lock(hashtextextended(escuela::text,4161));
  delete from public.colegio_reservas_evidencia where colegio_id=escuela and caduca<=now();
  with archivos as materialized (
    select name,metadata from storage.objects where bucket_id='colegios-evidencias'
      and name like escuela::text || '/%'
  ), guardados as (
    select count(*) total,coalesce(sum(case when metadata->>'size' ~ '^[0-9]{1,12}$'
      then (metadata->>'size')::bigint else 52428800 end),0) bytes
    from archivos
  ), en_curso as (
    select count(*) total,coalesce(sum(r.bytes),0) bytes
    from public.colegio_reservas_evidencia r where r.colegio_id=escuela and not exists (
      select 1 from archivos o where o.name=r.ruta
    )
  )
  select g.total,g.bytes,q.total,q.bytes into objetos,ocupados,pendientes,reservados
    from guardados g cross join en_curso q;
  if objetos+pendientes>=200 or ocupados+reservados+p_bytes>262144000 then
    return 'quota';
  end if;

  destino := escuela::text || '/' || gen_random_uuid()::text || '-' || p_archivo;
  insert into public.colegio_reservas_evidencia values(destino,escuela,p_bytes,now()+interval '10 minutes');
  return destino;
end;
$$;

create or replace function public.colegio_liberar_evidencia(p_ruta text)
returns void language sql security invoker set search_path=''
as $$
  delete from public.colegio_reservas_evidencia where ruta=p_ruta;
$$;

revoke all on function public.colegio_reservar_evidencia(uuid,text,integer),public.colegio_liberar_evidencia(text)
  from public,anon,authenticated;
grant execute on function public.colegio_reservar_evidencia(uuid,text,integer),public.colegio_liberar_evidencia(text)
  to service_role;

drop policy if exists colegios_archivos_subir on storage.objects;
drop policy if exists colegios_guardia on storage.objects;
create policy colegios_guardia on storage.objects as restrictive for all to public
  using (bucket_id <> 'colegios-evidencias' or public.colegio_acceso_archivo(name,true))
  with check (bucket_id <> 'colegios-evidencias');

commit;
