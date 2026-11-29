begin;

-- Ruta de incorporación. AAL1 solo revela a la propia cuenta que debe completar MFA.
create or replace function public.colegio_mfa_pendiente()
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.colegio_administradores a
    join auth.users u on u.id=a.usuario_id
    where u.id=auth.uid() and u.email_confirmed_at is not null and not u.is_anonymous
  ) and coalesce((select auth.jwt()->>'aal'),'') <> 'aal2';
$$;
revoke all on function public.colegio_mfa_pendiente() from public,anon,authenticated;
grant execute on function public.colegio_mfa_pendiente() to authenticated;

create or replace function public.colegio_es_admin()
returns boolean language sql stable security definer set search_path=''
as $$
  select coalesce((select auth.jwt()->>'aal'),'') = 'aal2' and exists (
    select 1 from public.colegio_administradores a
    join auth.users u on u.id=a.usuario_id
    where u.id=auth.uid() and u.email_confirmed_at is not null and not u.is_anonymous
  );
$$;
revoke all on function public.colegio_es_admin() from public,anon,authenticated;

commit;
