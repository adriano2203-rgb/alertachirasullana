begin;

create table if not exists public.registro_personal_pruebas (
  prueba text primary key,
  caduca timestamptz not null
);
create table if not exists public.registro_personal_pendientes (
  correo text primary key,
  prueba text not null,
  caduca timestamptz not null
);
alter table public.registro_personal_pruebas enable row level security;
alter table public.registro_personal_pendientes enable row level security;
revoke all on public.registro_personal_pruebas,public.registro_personal_pendientes from public,anon,authenticated;
grant select,insert,delete on public.registro_personal_pruebas,public.registro_personal_pendientes to service_role;

create or replace function public.registro_personal_admitir(p_huella text,p_prueba text,p_correo text)
returns text language plpgsql security invoker set search_path=''
as $$
declare
  hora timestamptz := date_trunc('hour',now(),'UTC');
  dia timestamptz := date_trunc('day',now(),'UTC');
begin
  if not coalesce(p_huella ~ '^[0-9a-f]{64}$' and p_prueba ~ '^[0-9a-f]{64}$'
    and p_correo ~ '^[a-z0-9][a-z0-9_-]{2,23}@cuentas[.]alertachira[.]invalid$',false) then
    return 'invalid';
  end if;
  perform pg_advisory_xact_lock(4160,1);
  delete from public.registro_personal_pruebas where caduca<=now();
  delete from public.registro_personal_pendientes where caduca<=now();
  delete from public.registro_personal_cuotas where tramo<dia-interval '1 day';

  insert into public.registro_personal_cuotas as c(tramo,huella) values(hora,p_huella)
    on conflict (tramo,huella) do update set intentos=c.intentos+1 where c.intentos<8;
  if not found then return 'quota'; end if;

  insert into public.registro_personal_pruebas values(p_prueba,now()+interval '10 minutes')
    on conflict do nothing;
  if not found then return 'proof'; end if;

  if exists(select 1 from auth.users where email=p_correo)
    or exists(select 1 from public.registro_personal_pendientes where correo=p_correo) then
    return 'taken';
  end if;

  if (select count(*) from auth.users
      where created_at>=dia and raw_app_meta_data->>'chira_account'='personal')
     + (select count(*) from public.registro_personal_pendientes p where not exists (
       select 1 from auth.users u where u.email=p.correo
     )) >= 500 then
    return 'quota';
  end if;

  insert into public.registro_personal_pendientes values(p_correo,p_prueba,now()+interval '10 minutes');
  return 'ok';
end;
$$;

create or replace function public.registro_personal_liberar(p_correo text,p_prueba text)
returns void language sql security invoker set search_path=''
as $$
  delete from public.registro_personal_pendientes where correo=p_correo and prueba=p_prueba;
$$;

revoke all on function public.registro_personal_admitir(text,text,text),public.registro_personal_liberar(text,text) from public,anon,authenticated;
grant execute on function public.registro_personal_admitir(text,text,text),public.registro_personal_liberar(text,text) to service_role;
grant usage on schema auth to service_role;
grant select (email,created_at,raw_app_meta_data) on auth.users to service_role;
commit;
