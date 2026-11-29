-- Inspección estática en Supabase SQL Editor.
-- Esta consulta NO reemplaza pruebas reales con cuentas A/B y token anónimo.
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies
where schemaname='public' and tablename in ('observaciones_ambientales','bitacora_moderacion')
order by tablename,policyname;

select table_name,privilege_type,grantee
from information_schema.role_table_grants
where table_schema='public' and table_name in ('observaciones_ambientales','bitacora_moderacion')
order by table_name,grantee,privilege_type;

select routine_name,security_type from information_schema.routines
where routine_schema='public' and routine_name in
('listar_observaciones_aprobadas','limitar_envios_observaciones','registrar_moderacion');
