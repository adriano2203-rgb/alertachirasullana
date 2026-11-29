-- Requiere la función de administración del portal de colegios.
begin;

create table if not exists public.avisos_salud (
  id uuid primary key default gen_random_uuid(),
  distrito text not null check (distrito in ('200601', '200602')),
  titulo text not null check (char_length(btrim(titulo)) between 4 and 100),
  resumen text not null check (char_length(btrim(resumen)) between 8 and 420),
  texto_claro text not null check (char_length(btrim(texto_claro)) between 8 and 300),
  accion text not null check (char_length(btrim(accion)) between 8 and 240),
  organismo text not null check (char_length(btrim(organismo)) between 2 and 80),
  fuente_url text not null check (
    char_length(fuente_url) <= 550 and
    fuente_url ~* '^https://([a-z0-9-]+[.])*gob[.]pe([/?#]|$)' and
    fuente_url !~ '[[:space:]]'
  ),
  fecha_fuente date not null check (isfinite(fecha_fuente)),
  vigente_hasta date not null check (isfinite(vigente_hasta) and vigente_hasta >= fecha_fuente),
  estado text not null default 'borrador' check (estado in ('borrador','publicado','retirado')),
  publicado_en timestamptz,
  actualizado_en timestamptz not null default clock_timestamp()
);

create index if not exists avisos_salud_publicados
  on public.avisos_salud(distrito,vigente_hasta)
  where estado='publicado';

create or replace function public.avisos_salud_control()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Lima')::date;
begin
  new.actualizado_en := clock_timestamp();
  if new.estado='publicado' then
    if new.fecha_fuente > hoy or new.vigente_hasta < hoy then
      raise exception 'Revisa la fecha de la fuente y la vigencia antes de publicar.' using errcode='22023';
    end if;
    if tg_op='INSERT' then
      new.publicado_en := clock_timestamp();
    elsif old.estado <> 'publicado' then
      new.publicado_en := clock_timestamp();
    else
      new.publicado_en := old.publicado_en;
    end if;
  elsif new.estado='borrador' then
    new.publicado_en := null;
  end if;
  return new;
end;
$$;
revoke all on function public.avisos_salud_control() from public, anon, authenticated;

drop trigger if exists avisos_salud_control on public.avisos_salud;
create trigger avisos_salud_control before insert or update on public.avisos_salud
for each row execute function public.avisos_salud_control();

alter table public.avisos_salud enable row level security;
revoke all on public.avisos_salud from public, anon, authenticated;
grant select on public.avisos_salud to anon, authenticated;
grant insert (distrito,titulo,resumen,texto_claro,accion,organismo,fuente_url,fecha_fuente,vigente_hasta)
  on public.avisos_salud to authenticated;
grant update (distrito,titulo,resumen,texto_claro,accion,organismo,fuente_url,fecha_fuente,vigente_hasta,estado)
  on public.avisos_salud to authenticated;

drop policy if exists avisos_salud_publico on public.avisos_salud;
create policy avisos_salud_publico on public.avisos_salud
  for select to anon, authenticated
  using (estado='publicado' and vigente_hasta >= (now() at time zone 'America/Lima')::date);

drop policy if exists avisos_salud_admin_lee on public.avisos_salud;
create policy avisos_salud_admin_lee on public.avisos_salud
  for select to authenticated
  using (exists(select 1 from public.colegio_contexto() where rol='admin'));

drop policy if exists avisos_salud_admin_inserta on public.avisos_salud;
create policy avisos_salud_admin_inserta on public.avisos_salud
  for insert to authenticated
  with check (estado='borrador' and exists(select 1 from public.colegio_contexto() where rol='admin'));

drop policy if exists avisos_salud_admin_edita on public.avisos_salud;
create policy avisos_salud_admin_edita on public.avisos_salud
  for update to authenticated
  using (exists(select 1 from public.colegio_contexto() where rol='admin'))
  with check (exists(select 1 from public.colegio_contexto() where rol='admin'));

commit;
