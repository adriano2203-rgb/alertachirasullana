begin;

create table if not exists public.registro_personal_cuotas (
  tramo timestamptz not null,
  huella text not null,
  intentos integer not null default 1 check (intentos>0),
  primary key (tramo, huella)
);

alter table public.registro_personal_cuotas enable row level security;
revoke all on public.registro_personal_cuotas from public, anon, authenticated;
grant select, insert, update, delete on public.registro_personal_cuotas to service_role;

create or replace function public.registro_personal_reservar(p_huella text)
returns boolean language plpgsql security invoker set search_path=''
as $$
declare
  hora timestamptz := date_trunc('hour',now(),'UTC');
  dia timestamptz := date_trunc('day',now(),'UTC');
begin
  if p_huella is null or p_huella !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into public.registro_personal_cuotas as quota(tramo, huella)
    values (hora, p_huella)
    on conflict (tramo, huella) do update
    set intentos=quota.intentos+1 where quota.intentos<8;
  if not found then return false; end if;

  insert into public.registro_personal_cuotas as quota(tramo, huella)
    values (dia, 'global')
    on conflict (tramo, huella) do update
    set intentos=quota.intentos+1 where quota.intentos<500;
  if not found then return false; end if;

  delete from public.registro_personal_cuotas where tramo<dia-interval '1 day';
  return true;
end;
$$;
revoke all on function public.registro_personal_reservar(text) from public, anon, authenticated;
grant execute on function public.registro_personal_reservar(text) to service_role;

drop policy if exists plan_prevencion_cuenta_personal on public.plan_prevencion;
create policy plan_prevencion_cuenta_personal on public.plan_prevencion as restrictive
  for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'chira_account')='personal')
  with check ((select auth.jwt()->'app_metadata'->>'chira_account')='personal');

commit;
