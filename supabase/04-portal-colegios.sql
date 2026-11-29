-- Ejecutar en el SQL Editor del proyecto Supabase. Independiente del módulo comunitario.
begin;

create table if not exists public.colegios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 2 and 120),
  activo boolean not null default true
);
create unique index if not exists colegios_nombre_unico on public.colegios (lower(nombre));

create table if not exists public.colegio_cuentas (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  colegio_id uuid not null unique references public.colegios(id) on delete cascade
);

create table if not exists public.colegio_administradores (
  usuario_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.colegios enable row level security;
alter table public.colegio_cuentas enable row level security;
alter table public.colegio_administradores enable row level security;
revoke all on public.colegios, public.colegio_cuentas, public.colegio_administradores from anon, authenticated;

create or replace function public.colegio_es_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.colegio_administradores admins
    join auth.users u on u.id = admins.usuario_id
    where u.id = auth.uid() and u.email_confirmed_at is not null and not u.is_anonymous
  );
$$;

create or replace function public.colegio_contexto()
returns table(rol text, colegio_id uuid, nombre text)
language sql stable security definer set search_path = ''
as $$
  select 'admin'::text, null::uuid, null::text where public.colegio_es_admin()
  union all
  select 'colegio'::text, c.id, c.nombre
  from public.colegios c join public.colegio_cuentas m on m.colegio_id = c.id
  join auth.users u on u.id = m.usuario_id
  where c.activo and m.usuario_id = auth.uid()
    and u.email_confirmed_at is not null and not u.is_anonymous
    and not public.colegio_es_admin();
$$;

create or replace function public.colegio_padron()
returns table(id uuid, nombre text, activo boolean, correo text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.nombre, c.activo, u.email::text
  from public.colegios c
  left join public.colegio_cuentas m on m.colegio_id = c.id
  left join auth.users u on u.id = m.usuario_id
  where public.colegio_es_admin()
  order by c.nombre, c.id;
$$;

-- p_id vacío crea el colegio. Con p_id actualiza el nombre o reasigna su cuenta.
create or replace function public.colegio_guardar(p_id uuid, p_nombre text, p_correo text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  cuenta uuid;
  destino uuid := p_id;
begin
  if not public.colegio_es_admin() then
    raise exception 'Solo una cuenta administradora puede guardar colegios' using errcode = '42501';
  end if;
  if p_nombre is null or char_length(btrim(p_nombre)) not between 2 and 120 then
    raise exception 'Escribe un nombre de colegio de 2 a 120 caracteres';
  end if;
  select id into strict cuenta
  from auth.users u
  where lower(u.email) = lower(btrim(p_correo)) and u.email_confirmed_at is not null and not u.is_anonymous
  for update;
  if exists (select 1 from public.colegio_administradores a where a.usuario_id = cuenta) then
    raise exception 'Usa una cuenta distinta de la cuenta administradora';
  end if;
  if destino is null then
    insert into public.colegios (nombre) values (btrim(p_nombre)) returning id into destino;
  else
    update public.colegios set nombre = btrim(p_nombre) where id = destino;
    if not found then raise exception 'El colegio ya no existe'; end if;
  end if;
  insert into public.colegio_cuentas (usuario_id, colegio_id) values (cuenta, destino)
  on conflict (colegio_id) do update set usuario_id = excluded.usuario_id;
  return destino;
exception
  when no_data_found then raise exception 'Crea y confirma este correo en Supabase Auth antes de vincularlo';
  when too_many_rows then raise exception 'Hay más de una cuenta con ese correo';
  when unique_violation then raise exception 'El nombre del colegio o la cuenta ya está en uso';
end;
$$;

create or replace function public.colegio_cambiar_estado(p_id uuid, p_activo boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.colegio_es_admin() then
    raise exception 'Solo una cuenta administradora puede cambiar accesos' using errcode = '42501';
  end if;
  update public.colegios set activo = p_activo where id = p_id;
  if not found then raise exception 'El colegio ya no existe'; end if;
end;
$$;

create or replace function public.colegio_acceso_archivo(p_ruta text, p_permitir_admin boolean)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null
    and cardinality(storage.foldername(p_ruta)) = 1
    and exists (
      select 1 from public.colegios c where c.id::text = (storage.foldername(p_ruta))[1]
      and exists (
        select 1 from public.colegio_contexto() acceso
        where (acceso.rol = 'admin' and p_permitir_admin) or acceso.colegio_id = c.id
      )
    );
$$;

revoke execute on function public.colegio_es_admin(), public.colegio_contexto(), public.colegio_padron(),
  public.colegio_guardar(uuid,text,text), public.colegio_cambiar_estado(uuid,boolean),
  public.colegio_acceso_archivo(text,boolean) from public, anon, authenticated;
grant execute on function public.colegio_contexto(), public.colegio_padron(),
  public.colegio_guardar(uuid,text,text), public.colegio_cambiar_estado(uuid,boolean) to authenticated;
-- La política restrictiva también se evalúa en solicitudes anónimas a Storage.
grant execute on function public.colegio_acceso_archivo(text,boolean) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('colegios-evidencias', 'colegios-evidencias', false, 52428800, array[
  'image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm',
  'application/pdf','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists colegios_guardia on storage.objects;
create policy colegios_guardia on storage.objects as restrictive for all to public
using (bucket_id <> 'colegios-evidencias' or public.colegio_acceso_archivo(name,true))
with check (bucket_id <> 'colegios-evidencias' or public.colegio_acceso_archivo(name,false));

drop policy if exists colegios_archivos_leer on storage.objects;
create policy colegios_archivos_leer on storage.objects for select to authenticated
using (bucket_id = 'colegios-evidencias' and public.colegio_acceso_archivo(name,true));

drop policy if exists colegios_archivos_subir on storage.objects;
create policy colegios_archivos_subir on storage.objects for insert to authenticated
with check (bucket_id = 'colegios-evidencias' and public.colegio_acceso_archivo(name,false));

drop policy if exists colegios_archivos_borrar on storage.objects;
create policy colegios_archivos_borrar on storage.objects for delete to authenticated
using (bucket_id = 'colegios-evidencias' and public.colegio_acceso_archivo(name,true));

commit;
