-- ALERTA CHIRA 4.1: ejecutar EN STAGING y comprobar RLS con dos identidades antes de habilitar comunidad.
-- Solo se sincronizan OBSERVACIONES AMBIENTALES autorizadas. Ninguna evaluación
-- de síntomas, temperatura, nombre ni historial clínico se guarda en esta tabla.
-- Revisa RLS y permisos ANTES de hacer público tu sitio.

create table if not exists public.observaciones_ambientales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  local_id text not null check (char_length(local_id) between 5 and 70 and local_id ~ '^[A-Za-z0-9_-]+$'),
  district text not null check (district in (
    'Sullana','Bellavista','Marcavelica','Querecotillo','Salitral',
    'Lancones','Ignacio Escudero','Miguel Checa'
  )),
  category text not null check (category in (
    'Agua estancada','Recipientes descubiertos','Basura acumulada',
    'Posible agua contaminada','Presencia de roedores'
  )),
  description text not null default '' check (char_length(description) <= 160),
  latitude double precision,
  longitude double precision,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  created_at timestamptz not null default now(),
  unique (owner_id, local_id),
  constraint ubicacion_completa check ((latitude is null and longitude is null) or (latitude is not null and longitude is not null)),
  constraint limites_geo check ((latitude is null and longitude is null) or
    (latitude between -5.5 and -4.2 and longitude between -81.4 and -80.1))
);
create index if not exists obs_por_estado_fecha on public.observaciones_ambientales (estado, created_at desc);
create index if not exists obs_por_propietario on public.observaciones_ambientales (owner_id, created_at desc);

alter table public.observaciones_ambientales enable row level security;
-- Privilegios mínimos: nadie accede a las filas de otra persona.
revoke all on table public.observaciones_ambientales from public, anon, authenticated;
grant select, delete on table public.observaciones_ambientales to authenticated;
grant insert (owner_id, local_id, district, category, description, latitude, longitude) on table public.observaciones_ambientales to authenticated;

-- El propietario solo puede leer, crear y eliminar sus propias observaciones.
-- Deliberadamente NO existe política ni permiso de UPDATE para visitantes.
drop policy if exists "obs_select_propias" on public.observaciones_ambientales;
create policy "obs_select_propias" on public.observaciones_ambientales
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "obs_insert_propias_pendientes" on public.observaciones_ambientales;
create policy "obs_insert_propias_pendientes" on public.observaciones_ambientales
  for insert to authenticated with check (owner_id = (select auth.uid()) and estado = 'pendiente');
drop policy if exists "obs_delete_propias" on public.observaciones_ambientales;
create policy "obs_delete_propias" on public.observaciones_ambientales
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Límite básico por identidad; no evita ataques Sybil con muchas cuentas.
create or replace function public.limitar_envios_observaciones()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.observaciones_ambientales
      where owner_id = new.owner_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Límite diario de 10 observaciones alcanzado';
  end if;
  return new;
end;
$$;
revoke all on function public.limitar_envios_observaciones() from public, anon, authenticated;
drop trigger if exists tr_limitar_envios_observaciones on public.observaciones_ambientales;
create trigger tr_limitar_envios_observaciones before insert on public.observaciones_ambientales
  for each row execute function public.limitar_envios_observaciones();

-- ÚNICA consulta abierta: solo reportes aprobados y campos no identificatorios.
-- No devuelve owner_id, texto libre ni coordenadas de precisión original.
-- Privacidad: redondeo a 2 decimales (aprox. 1 km); aun así, moderar los puntos.
create or replace function public.listar_observaciones_aprobadas()
returns table (
  id uuid, district text, category text,
  approx_lat double precision, approx_lon double precision, observed_on date
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.district, o.category,
    case when o.latitude is not null then round(o.latitude::numeric, 2)::double precision else null end,
    case when o.longitude is not null then round(o.longitude::numeric, 2)::double precision else null end,
    (o.created_at at time zone 'America/Lima')::date
  from public.observaciones_ambientales as o
  where o.estado = 'aprobado'
  order by o.created_at desc
  limit 200;
$$;
revoke all on function public.listar_observaciones_aprobadas() from public, anon, authenticated;
grant execute on function public.listar_observaciones_aprobadas() to anon, authenticated;

comment on table public.observaciones_ambientales is 'Reportes ciudadanos, no casos médicos. Requiere revisión manual antes de aprobación.';
comment on function public.listar_observaciones_aprobadas() is 'Lista pública minimizada y aprobada. No devuelve autores, textos libres ni coordenadas exactas.';


-- 4.1: bitácora de moderación administrada SOLO en servidor.
-- Los visitantes NO tienen privilegios UPDATE, ni pueden escribir/leer la bitácora.
alter table public.observaciones_ambientales
  add column if not exists review_note text check (review_note is null or char_length(review_note) <= 300);
alter table public.observaciones_ambientales
  add column if not exists reviewed_at timestamptz;

create table if not exists public.bitacora_moderacion (
  id bigint generated by default as identity primary key,
  observation_id uuid not null,
  previous_state text not null,
  next_state text not null,
  reviewer_role text not null,
  reviewed_at timestamptz not null default now(),
  rationale text not null default ''
);
alter table public.bitacora_moderacion enable row level security;
revoke all on public.bitacora_moderacion from PUBLIC, anon, authenticated;
revoke all on sequence public.bitacora_moderacion_id_seq from PUBLIC, anon, authenticated;

create or replace function public.registrar_moderacion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.estado is distinct from new.estado then
    insert into public.bitacora_moderacion
      (observation_id, previous_state, next_state, reviewer_role, rationale)
    values
      (new.id, old.estado, new.estado, current_user, coalesce(new.review_note,''));
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.registrar_moderacion() from PUBLIC, anon, authenticated;
drop trigger if exists tr_moderacion_observaciones on public.observaciones_ambientales;
create trigger tr_moderacion_observaciones before update of estado
  on public.observaciones_ambientales for each row execute function public.registrar_moderacion();

-- Deben revisarse manualmente RLS, permisos, seguridad de funciones y retención.
-- Una fuente oficial de epidemiología NO se obtiene de esta tabla.
