-- Instalar después de 04-portal-colegios.sql. Ejecutar todo en Supabase SQL Editor.
begin;

create table if not exists public.zonas_celdas (
  fila smallint not null,
  columna smallint not null,
  ubigeo text not null check (ubigeo in ('200601','200602','200603','200604','200605','200606','200607','200608')),
  primary key (fila,columna)
);
alter table public.zonas_celdas enable row level security;
revoke all on public.zonas_celdas from public, anon, authenticated;

-- INICIO CUADRICULA
insert into public.zonas_celdas(fila,columna,ubigeo)
select tramo.fila, col, tramo.ubigeo from (values
  (-529,-8086,-8085,'200606'),
  (-528,-8086,-8085,'200606'),
  (-527,-8086,-8084,'200606'),
  (-526,-8086,-8084,'200606'),
  (-525,-8086,-8084,'200606'),
  (-524,-8086,-8084,'200606'),
  (-523,-8086,-8084,'200606'),
  (-522,-8086,-8081,'200606'),
  (-521,-8086,-8081,'200606'),
  (-520,-8085,-8080,'200606'),
  (-519,-8085,-8080,'200606'),
  (-518,-8085,-8079,'200606'),
  (-517,-8085,-8078,'200606'),
  (-516,-8085,-8078,'200606'),
  (-515,-8085,-8077,'200606'),
  (-514,-8085,-8076,'200606'),
  (-513,-8085,-8075,'200606'),
  (-512,-8085,-8075,'200606'),
  (-511,-8085,-8074,'200606'),
  (-510,-8085,-8074,'200606'),
  (-509,-8085,-8074,'200606'),
  (-508,-8085,-8073,'200606'),
  (-507,-8085,-8073,'200606'),
  (-506,-8085,-8073,'200606'),
  (-505,-8085,-8072,'200606'),
  (-504,-8085,-8072,'200606'),
  (-503,-8085,-8071,'200606'),
  (-502,-8085,-8071,'200606'),
  (-502,-8070,-8066,'200601'),
  (-501,-8085,-8071,'200606'),
  (-501,-8070,-8066,'200601'),
  (-500,-8085,-8071,'200606'),
  (-500,-8070,-8066,'200601'),
  (-499,-8085,-8071,'200606'),
  (-499,-8070,-8066,'200601'),
  (-498,-8085,-8071,'200606'),
  (-498,-8070,-8064,'200601'),
  (-497,-8085,-8071,'200606'),
  (-497,-8070,-8064,'200601'),
  (-496,-8085,-8071,'200606'),
  (-496,-8070,-8063,'200601'),
  (-495,-8084,-8072,'200606'),
  (-495,-8071,-8063,'200601'),
  (-494,-8083,-8072,'200606'),
  (-494,-8071,-8062,'200601'),
  (-493,-8083,-8073,'200606'),
  (-493,-8072,-8062,'200601'),
  (-492,-8085,-8085,'200603'),
  (-492,-8083,-8074,'200606'),
  (-492,-8073,-8061,'200601'),
  (-491,-8086,-8085,'200603'),
  (-491,-8083,-8074,'200606'),
  (-491,-8073,-8060,'200601'),
  (-490,-8089,-8085,'200603'),
  (-490,-8084,-8084,'200605'),
  (-490,-8083,-8077,'200606'),
  (-490,-8076,-8075,'200605'),
  (-490,-8074,-8072,'200601'),
  (-490,-8071,-8071,'200605'),
  (-490,-8070,-8069,'200601'),
  (-490,-8068,-8068,'200602'),
  (-490,-8067,-8058,'200601'),
  (-489,-8094,-8091,'200603'),
  (-489,-8089,-8084,'200603'),
  (-489,-8083,-8078,'200605'),
  (-489,-8077,-8077,'200606'),
  (-489,-8076,-8075,'200605'),
  (-489,-8074,-8074,'200601'),
  (-489,-8073,-8071,'200605'),
  (-489,-8070,-8069,'200608'),
  (-489,-8068,-8068,'200602'),
  (-489,-8067,-8058,'200601'),
  (-488,-8094,-8084,'200603'),
  (-488,-8083,-8071,'200605'),
  (-488,-8070,-8069,'200608'),
  (-488,-8068,-8056,'200601'),
  (-487,-8095,-8083,'200603'),
  (-487,-8082,-8070,'200605'),
  (-487,-8069,-8068,'200608'),
  (-487,-8067,-8067,'200601'),
  (-487,-8066,-8066,'200607'),
  (-487,-8065,-8056,'200601'),
  (-486,-8095,-8083,'200603'),
  (-486,-8082,-8071,'200605'),
  (-486,-8070,-8067,'200608'),
  (-486,-8066,-8065,'200607'),
  (-486,-8064,-8056,'200601'),
  (-485,-8094,-8083,'200603'),
  (-485,-8082,-8071,'200605'),
  (-485,-8070,-8068,'200608'),
  (-485,-8067,-8065,'200607'),
  (-485,-8064,-8055,'200601'),
  (-484,-8094,-8084,'200603'),
  (-484,-8083,-8071,'200605'),
  (-484,-8070,-8068,'200608'),
  (-484,-8067,-8063,'200607'),
  (-484,-8062,-8054,'200601'),
  (-483,-8093,-8085,'200603'),
  (-483,-8084,-8071,'200605'),
  (-483,-8070,-8068,'200608'),
  (-483,-8067,-8062,'200607'),
  (-483,-8061,-8053,'200601'),
  (-483,-8050,-8042,'200601'),
  (-482,-8093,-8084,'200603'),
  (-482,-8083,-8071,'200605'),
  (-482,-8070,-8068,'200608'),
  (-482,-8067,-8062,'200607'),
  (-482,-8061,-8042,'200601'),
  (-481,-8093,-8085,'200603'),
  (-481,-8084,-8070,'200605'),
  (-481,-8069,-8068,'200608'),
  (-481,-8067,-8062,'200607'),
  (-481,-8061,-8039,'200601'),
  (-480,-8094,-8085,'200603'),
  (-480,-8084,-8070,'200605'),
  (-480,-8069,-8068,'200608'),
  (-480,-8067,-8060,'200607'),
  (-480,-8059,-8036,'200601'),
  (-479,-8095,-8085,'200603'),
  (-479,-8084,-8069,'200605'),
  (-479,-8068,-8060,'200607'),
  (-479,-8059,-8036,'200601'),
  (-478,-8096,-8084,'200603'),
  (-478,-8083,-8069,'200605'),
  (-478,-8068,-8057,'200607'),
  (-478,-8056,-8037,'200601'),
  (-477,-8093,-8085,'200603'),
  (-477,-8084,-8069,'200605'),
  (-477,-8068,-8057,'200607'),
  (-477,-8056,-8038,'200601'),
  (-476,-8088,-8085,'200603'),
  (-476,-8084,-8069,'200605'),
  (-476,-8068,-8056,'200607'),
  (-476,-8055,-8039,'200601'),
  (-475,-8085,-8069,'200605'),
  (-475,-8068,-8056,'200607'),
  (-475,-8055,-8040,'200601'),
  (-474,-8085,-8068,'200605'),
  (-474,-8067,-8056,'200607'),
  (-474,-8055,-8049,'200601'),
  (-474,-8048,-8047,'200604'),
  (-474,-8046,-8040,'200601'),
  (-473,-8086,-8068,'200605'),
  (-473,-8067,-8055,'200607'),
  (-473,-8054,-8050,'200601'),
  (-473,-8049,-8047,'200604'),
  (-473,-8046,-8041,'200601'),
  (-472,-8086,-8067,'200605'),
  (-472,-8066,-8055,'200607'),
  (-472,-8054,-8050,'200601'),
  (-472,-8049,-8042,'200604'),
  (-472,-8041,-8041,'200601'),
  (-471,-8086,-8065,'200605'),
  (-471,-8064,-8055,'200607'),
  (-471,-8054,-8050,'200601'),
  (-471,-8049,-8042,'200604'),
  (-470,-8087,-8065,'200605'),
  (-470,-8064,-8054,'200607'),
  (-470,-8053,-8051,'200601'),
  (-470,-8050,-8041,'200604'),
  (-469,-8088,-8064,'200605'),
  (-469,-8063,-8056,'200607'),
  (-469,-8055,-8054,'200604'),
  (-469,-8053,-8053,'200607'),
  (-469,-8052,-8052,'200601'),
  (-469,-8051,-8041,'200604'),
  (-468,-8089,-8064,'200605'),
  (-468,-8063,-8056,'200607'),
  (-468,-8055,-8040,'200604'),
  (-467,-8090,-8064,'200605'),
  (-467,-8063,-8056,'200607'),
  (-467,-8055,-8038,'200604'),
  (-466,-8091,-8065,'200605'),
  (-466,-8064,-8056,'200607'),
  (-466,-8055,-8036,'200604'),
  (-465,-8092,-8065,'200605'),
  (-465,-8064,-8056,'200607'),
  (-465,-8055,-8036,'200604'),
  (-464,-8092,-8064,'200605'),
  (-464,-8063,-8057,'200607'),
  (-464,-8056,-8035,'200604'),
  (-463,-8093,-8064,'200605'),
  (-463,-8063,-8063,'200604'),
  (-463,-8062,-8060,'200607'),
  (-463,-8059,-8059,'200604'),
  (-463,-8058,-8056,'200607'),
  (-463,-8055,-8034,'200604'),
  (-462,-8092,-8064,'200605'),
  (-462,-8063,-8032,'200604'),
  (-461,-8091,-8063,'200605'),
  (-461,-8062,-8030,'200604'),
  (-460,-8089,-8065,'200605'),
  (-460,-8064,-8028,'200604'),
  (-459,-8089,-8065,'200605'),
  (-459,-8064,-8022,'200604'),
  (-458,-8089,-8065,'200605'),
  (-458,-8064,-8021,'200604'),
  (-457,-8090,-8065,'200605'),
  (-457,-8064,-8021,'200604'),
  (-456,-8090,-8064,'200605'),
  (-456,-8063,-8022,'200604'),
  (-455,-8092,-8067,'200605'),
  (-455,-8066,-8065,'200604'),
  (-455,-8064,-8064,'200605'),
  (-455,-8063,-8023,'200604'),
  (-454,-8092,-8068,'200605'),
  (-454,-8067,-8023,'200604'),
  (-453,-8092,-8069,'200605'),
  (-453,-8068,-8023,'200604'),
  (-452,-8091,-8067,'200605'),
  (-452,-8066,-8023,'200604'),
  (-451,-8090,-8067,'200605'),
  (-451,-8066,-8022,'200604'),
  (-450,-8088,-8068,'200605'),
  (-450,-8067,-8022,'200604'),
  (-449,-8088,-8069,'200605'),
  (-449,-8068,-8022,'200604'),
  (-448,-8088,-8071,'200605'),
  (-448,-8070,-8041,'200604'),
  (-448,-8036,-8023,'200604'),
  (-447,-8087,-8072,'200605'),
  (-447,-8071,-8042,'200604'),
  (-447,-8033,-8022,'200604'),
  (-446,-8085,-8073,'200605'),
  (-446,-8072,-8045,'200604'),
  (-446,-8032,-8023,'200604'),
  (-445,-8085,-8073,'200605'),
  (-445,-8072,-8046,'200604'),
  (-445,-8030,-8024,'200604'),
  (-444,-8086,-8073,'200605'),
  (-444,-8072,-8046,'200604'),
  (-444,-8029,-8029,'200604'),
  (-444,-8027,-8027,'200604'),
  (-443,-8085,-8074,'200605'),
  (-443,-8073,-8046,'200604'),
  (-442,-8085,-8074,'200605'),
  (-442,-8073,-8046,'200604'),
  (-441,-8085,-8073,'200605'),
  (-441,-8072,-8046,'200604'),
  (-440,-8083,-8074,'200605'),
  (-440,-8073,-8046,'200604'),
  (-439,-8084,-8073,'200605'),
  (-439,-8072,-8046,'200604'),
  (-438,-8086,-8073,'200605'),
  (-438,-8072,-8046,'200604'),
  (-437,-8088,-8072,'200605'),
  (-437,-8071,-8045,'200604'),
  (-436,-8088,-8074,'200605'),
  (-436,-8073,-8073,'200604'),
  (-436,-8072,-8072,'200605'),
  (-436,-8071,-8044,'200604'),
  (-435,-8088,-8075,'200605'),
  (-435,-8074,-8044,'200604'),
  (-434,-8087,-8077,'200605'),
  (-434,-8076,-8044,'200604'),
  (-433,-8087,-8078,'200605'),
  (-433,-8077,-8043,'200604'),
  (-432,-8092,-8092,'200605'),
  (-432,-8090,-8078,'200605'),
  (-432,-8077,-8042,'200604'),
  (-431,-8093,-8077,'200605'),
  (-431,-8076,-8041,'200604'),
  (-430,-8094,-8076,'200605'),
  (-430,-8075,-8040,'200604'),
  (-429,-8094,-8075,'200605'),
  (-429,-8074,-8038,'200604'),
  (-428,-8093,-8075,'200605'),
  (-428,-8074,-8038,'200604'),
  (-427,-8093,-8074,'200605'),
  (-427,-8073,-8037,'200604'),
  (-426,-8093,-8073,'200605'),
  (-426,-8072,-8036,'200604'),
  (-425,-8093,-8073,'200605'),
  (-425,-8072,-8035,'200604'),
  (-424,-8092,-8073,'200605'),
  (-424,-8072,-8035,'200604'),
  (-423,-8091,-8073,'200605'),
  (-423,-8071,-8066,'200604'),
  (-423,-8061,-8034,'200604'),
  (-422,-8092,-8073,'200605'),
  (-422,-8072,-8068,'200604'),
  (-422,-8060,-8042,'200604'),
  (-422,-8040,-8037,'200604'),
  (-422,-8035,-8033,'200604'),
  (-421,-8092,-8074,'200605'),
  (-421,-8073,-8069,'200604'),
  (-421,-8059,-8046,'200604'),
  (-421,-8044,-8043,'200604'),
  (-421,-8038,-8037,'200604'),
  (-421,-8032,-8032,'200604'),
  (-420,-8093,-8073,'200605'),
  (-420,-8072,-8070,'200604'),
  (-420,-8058,-8046,'200604'),
  (-419,-8094,-8090,'200605'),
  (-419,-8083,-8074,'200605'),
  (-419,-8057,-8046,'200604'),
  (-418,-8093,-8093,'200605'),
  (-418,-8056,-8046,'200604'),
  (-417,-8056,-8046,'200604'),
  (-416,-8055,-8046,'200604'),
  (-415,-8055,-8046,'200604'),
  (-414,-8054,-8046,'200604'),
  (-413,-8053,-8048,'200604'),
  (-413,-8046,-8046,'200604'),
  (-412,-8053,-8047,'200604'),
  (-411,-8052,-8048,'200604'),
  (-410,-8051,-8049,'200604'),
  (-409,-8049,-8049,'200604')
) as tramo(fila,primera,ultima,ubigeo)
cross join lateral generate_series(tramo.primera,tramo.ultima) as col
on conflict (fila,columna) do update set ubigeo=excluded.ubigeo
where public.zonas_celdas.ubigeo is distinct from excluded.ubigeo;
-- FIN CUADRICULA

create table if not exists public.zonas_propuestas (
  id uuid primary key default gen_random_uuid(),
  propietario uuid not null references auth.users(id) on delete cascade,
  solicitud uuid not null,
  fila smallint not null,
  columna smallint not null,
  categoria text not null,
  motivo text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada','retirada')),
  enviada_en timestamptz not null default now(),
  revisada_en timestamptz,
  revisada_por uuid references auth.users(id) on delete set null,
  foreign key (fila,columna) references public.zonas_celdas(fila,columna),
  unique (propietario,solicitud),
  check (
    (categoria = 'dengue' and motivo in ('recipientes','agua_estancada','otro_indicio')) or
    (categoria = 'leptospirosis' and motivo in ('aniego','roedores','otro_indicio'))
  )
);
create index if not exists zonas_por_estado on public.zonas_propuestas(estado,enviada_en);
create index if not exists zonas_por_propietario on public.zonas_propuestas(propietario,enviada_en);
alter table public.zonas_propuestas enable row level security;
revoke all on public.zonas_propuestas from public, anon, authenticated;

create or replace function public.zonas_enviar(p_solicitud uuid,p_fila smallint,p_columna smallint,p_categoria text,p_motivo text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  propuesta public.zonas_propuestas%rowtype;
begin
  if actor is null then raise exception 'Inicia una sesión verificada para enviar una zona' using errcode = '42501'; end if;
  if p_solicitud is null or p_motivo is null or p_categoria is null
     or not exists (select 1 from public.zonas_celdas c where c.fila=p_fila and c.columna=p_columna) then
    raise exception 'Completa la selección dentro de la provincia de Sullana' using errcode = '22023';
  end if;
  if not (
    (p_categoria='dengue' and p_motivo in ('recipientes','agua_estancada','otro_indicio')) or
    (p_categoria='leptospirosis' and p_motivo in ('aniego','roedores','otro_indicio'))
  ) then raise exception 'La categoría o el indicio no es válido' using errcode = '22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(actor::text,4803));
  select z.* into propuesta from public.zonas_propuestas z where z.propietario=actor and z.solicitud=p_solicitud;
  if found then
    if (propuesta.fila,propuesta.columna,propuesta.categoria,propuesta.motivo)
       is distinct from (p_fila,p_columna,p_categoria,p_motivo) then
      raise exception 'Esta solicitud ya se usó para una selección distinta' using errcode = '22023';
    end if;
    return propuesta.id;
  end if;
  if (select count(*) from public.zonas_propuestas z
      where z.propietario=actor and z.enviada_en > now() - interval '24 hours') >= 5 then
    raise exception 'Alcanzaste el límite de cinco propuestas por día' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.zonas_propuestas z
             where z.propietario=actor and z.fila=p_fila and z.columna=p_columna and z.categoria=p_categoria
               and z.estado in ('pendiente','aprobada')) then
    raise exception 'Ya enviaste esta zona para esta categoría' using errcode = 'P0001';
  end if;
  insert into public.zonas_propuestas(propietario,solicitud,fila,columna,categoria,motivo)
  values(actor,p_solicitud,p_fila,p_columna,p_categoria,p_motivo) returning id into propuesta.id;
  return propuesta.id;
end;
$$;

create or replace function public.zonas_publicadas()
returns table(fila smallint,columna smallint,ubigeo text,categoria text,fecha date)
language sql stable security definer set search_path = ''
as $$
  select z.fila,z.columna,c.ubigeo,z.categoria,(max(z.revisada_en) at time zone 'America/Lima')::date
  from public.zonas_propuestas z
  join public.zonas_celdas c on c.fila=z.fila and c.columna=z.columna
  where z.estado='aprobada'
  group by z.fila,z.columna,c.ubigeo,z.categoria
  order by z.fila,z.columna,z.categoria;
$$;

create or replace function public.zonas_mis_propuestas()
returns table(fila smallint,columna smallint,ubigeo text,categoria text,estado text,fecha date)
language sql stable security definer set search_path = ''
as $$
  select z.fila,z.columna,c.ubigeo,z.categoria,z.estado,(z.enviada_en at time zone 'America/Lima')::date
  from public.zonas_propuestas z
  join public.zonas_celdas c on c.fila=z.fila and c.columna=z.columna
  where z.propietario=auth.uid()
  order by z.enviada_en desc limit 30;
$$;

create or replace function public.zonas_cola(p_estado text)
returns table(id uuid,fila smallint,columna smallint,ubigeo text,categoria text,motivo text,estado text,fecha date)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.colegio_es_admin() then raise exception 'Solo la administración puede revisar zonas' using errcode = '42501'; end if;
  if p_estado is null or p_estado not in ('pendiente','aprobada') then
    raise exception 'Estado de revisión no válido' using errcode = '22023';
  end if;
  return query select z.id,z.fila,z.columna,c.ubigeo,z.categoria,z.motivo,z.estado,(z.enviada_en at time zone 'America/Lima')::date
  from public.zonas_propuestas z
  join public.zonas_celdas c on c.fila=z.fila and c.columna=z.columna
  where z.estado=p_estado
  order by (case when p_estado='pendiente' then z.enviada_en end) asc,
           (case when p_estado='aprobada' then z.revisada_en end) desc, z.id
  limit 150;
end;
$$;

create or replace function public.zonas_moderar(p_id uuid,p_decision text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not public.colegio_es_admin() then raise exception 'Solo la administración puede revisar zonas' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('aprobada','rechazada','retirada') then
    raise exception 'Decisión no válida' using errcode = '22023';
  end if;
  update public.zonas_propuestas z
  set estado=p_decision,revisada_en=now(),revisada_por=auth.uid()
  where z.id=p_id and ((z.estado='pendiente' and p_decision in ('aprobada','rechazada'))
       or (z.estado='aprobada' and p_decision='retirada'));
  return found or exists (select 1 from public.zonas_propuestas z where z.id=p_id and z.estado=p_decision);
end;
$$;

create or replace function public.zonas_borrar_mis_propuestas()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  cantidad integer;
begin
  if actor is null then raise exception 'Se necesita la sesión original' using errcode = '42501'; end if;
  delete from public.zonas_propuestas z where z.propietario=actor;
  get diagnostics cantidad = row_count;
  return cantidad;
end;
$$;

revoke all on function public.zonas_enviar(uuid,smallint,smallint,text,text),
  public.zonas_publicadas(), public.zonas_mis_propuestas(), public.zonas_cola(text),
  public.zonas_moderar(uuid,text), public.zonas_borrar_mis_propuestas() from public, anon, authenticated;
grant execute on function public.zonas_publicadas() to anon, authenticated;
grant execute on function public.zonas_enviar(uuid,smallint,smallint,text,text),
  public.zonas_mis_propuestas(), public.zonas_cola(text), public.zonas_moderar(uuid,text),
  public.zonas_borrar_mis_propuestas() to authenticated;

commit;
