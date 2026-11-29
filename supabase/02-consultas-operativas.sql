-- Ejecutar SOLO desde el SQL Editor de Supabase como administrador, NUNCA en el navegador.
-- 1. Solicitudes pendientes (sin datos clínicos).
select id, created_at, district, category, description, latitude, longitude
from public.observaciones_ambientales where estado='pendiente'
order by created_at asc limit 50;

-- 2. Revisar UN reporte tras comprobar la calidad del dato y privacidad.
-- Sustituye el UUID entre comillas por uno REAL del reporte que revisarás.
-- UPDATE public.observaciones_ambientales SET estado='aprobado',
--   review_note='Revisada por moderación humana; no es un caso médico'
-- WHERE id = '00000000-0000-0000-0000-000000000000' AND estado='pendiente';

-- 3. Rechazo con motivo y registro en bitácora.
-- UPDATE public.observaciones_ambientales SET estado='rechazado',
--   review_note='Reporte fuera de alcance o sin referencia suficiente'
-- WHERE id = '00000000-0000-0000-0000-000000000000' AND estado='pendiente';

-- 4. Inspección de decisiones en bitácora.
select observation_id,previous_state,next_state,reviewer_role,reviewed_at,rationale
from public.bitacora_moderacion order by reviewed_at desc limit 100;

-- 5. Limpieza según plazos aprobados y comunicados en política de privacidad.
-- No ejecutar sin respaldo, aprobación del responsable y procedimiento de eliminación.
-- DELETE FROM public.observaciones_ambientales
-- WHERE estado IN ('pendiente','rechazado') AND created_at < now() - interval '90 days';
-- DELETE FROM public.observaciones_ambientales
-- WHERE estado = 'aprobado' AND created_at < now() - interval '365 days';
