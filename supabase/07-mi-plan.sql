-- Datos de prevención voluntarios. Una fila por tarea y cuenta.
begin;

create table if not exists public.plan_prevencion (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tarea text not null check (tarea in ('agua-tapada','criaderos','basura','botas')),
  semana date not null check (isfinite(semana) and extract(isodow from semana)=1),
  primary key (usuario_id,tarea)
);

alter table public.plan_prevencion enable row level security;
revoke all on public.plan_prevencion from public,anon,authenticated;
grant select,delete on public.plan_prevencion to authenticated;
grant insert (tarea,semana), update (tarea,semana) on public.plan_prevencion to authenticated;

drop policy if exists plan_prevencion_lee on public.plan_prevencion;
create policy plan_prevencion_lee on public.plan_prevencion for select to authenticated
  using (usuario_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));

drop policy if exists plan_prevencion_guarda on public.plan_prevencion;
create policy plan_prevencion_guarda on public.plan_prevencion for insert to authenticated
  with check (
    usuario_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and semana=date_trunc('week',now() at time zone 'America/Lima')::date
  );

drop policy if exists plan_prevencion_actualiza on public.plan_prevencion;
create policy plan_prevencion_actualiza on public.plan_prevencion for update to authenticated
  using (usuario_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false))
  with check (
    usuario_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and semana=date_trunc('week',now() at time zone 'America/Lima')::date
  );

drop policy if exists plan_prevencion_borra on public.plan_prevencion;
create policy plan_prevencion_borra on public.plan_prevencion for delete to authenticated
  using (usuario_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));

commit;
