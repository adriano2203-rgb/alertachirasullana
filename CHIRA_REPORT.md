# Chira Report

Desde **Participación comunitaria** se puede abrir `reporte.html`. El panel privado está en `reporte-admin.html`. Mientras el servicio está desactivado, la página ofrece guardar una observación en el dispositivo con el formulario anterior. Los registros locales siguen separados y conservan su funcionamiento sin conexión.

## Registro y seguimiento

1. La persona indica distrito, tipo y descripción. Puede compartir una posición aproximada y adjuntar una foto. El registro centralizado requiere conexión y una verificación Turnstile.
2. La función Edge valida la solicitud, vuelve a codificar la foto en JPEG e inserta, en una transacción, la incidencia, su evidencia y el primer evento. Un formulario que reintenta el mismo envío durante esa visita conserva el código. El código tiene 128 bits, se entrega a la persona y se conserva en la base únicamente como hash. Compártelo solo con quien deba consultar el estado.
3. La consulta vuelve a solicitar Turnstile. El código permite ver categoría, distrito, estado y fechas. Las referencias internas, las descripciones, las imágenes y la ubicación quedan en el entorno privado.
4. Tras recibir el código, guárdalo de forma segura. La página mantiene el formulario y el código en memoria y los limpia al salir. La ubicación original se reduce a una cuadrícula de 0,02° antes del envío. El distrito declarado sigue siendo la referencia administrativa.

La detección de posibles duplicados utiliza tipo y distrito iguales, siete días de diferencia como máximo y coincidencia de cuadrícula o de descripción normalizada. La moderación revisa y puede archivar vinculando el anterior. Las sugerencias quedan en la bandeja privada y requieren revisión humana.

## Permisos y estados

| Acción | Permiso y comprobación |
| --- | --- |
| Recibido | Se genera cuando termina el registro transaccional. |
| Pendiente de revisión y Validado | Cuenta de moderación autorizada con MFA AAL2. Solo avanza en secuencia. |
| Derivado | Miembro AAL2 de una entidad activa con jurisdicción en el distrito. El miembro confirma la recepción y aporta un folio o referencia. La entidad queda asignada. |
| En atención y Solucionado | Miembro AAL2 de la entidad asignada, con alcance vigente. Requiere confirmación y referencia nueva de la actuación. |
| Archivado o rechazado | Cuenta de moderación con motivo registrado. La auditoría conserva el estado anterior. |
| Evidencia | Moderación o entidad asignada dentro de su alcance. La lectura se audita. |
| Estadísticas | Mes cerrado y sellado por el operador. Publicación por distrito y tipo, mínimo cinco incidencias validadas en el grupo, sin cruzar con fecha, estado, foto, coordenadas u otros atributos. Se excluyen duplicados vinculados. |

La migración no registra entidades ni otorga roles a cuentas preexistentes. Comprueba la identidad del titular, el mandato de su entidad y la cobertura territorial antes de incorporar un miembro. Revoca la membresía o desactiva la entidad cuando pierda autorización. Conserva la evidencia de la acreditación en el registro de acceso del operador. Cada transición guarda actor, estado previo, fecha y referencia privada. El identificador del operador queda fuera de los datos obtenidos con el código.

El esquema privado tiene RLS y carece de permisos para `anon` y `authenticated`. Las funciones públicas se ejecutan como invocador y su permiso de ejecución pertenece a `service_role`. La clave de servicio se usa en la Edge Function. Las fotos se conservan en una tabla privada y esta operación evita rutas públicas o enlaces de descarga. Se vuelve a codificar la imagen mediante píxeles con límite de tamaño y resolución, lo que retira EXIF, GPS y nombres de archivo. Evita evidencias donde el propio contenido muestre rostros, placas o domicilios.

## Configuración de staging

1. Aplica `supabase/migrations/*_chira_report.sql` en una base de staging. Comprueba que `chira_report_private.settings` deja `intake_enabled` y `stats_enabled` en falso y que la Data API expone solamente los esquemas previstos. Nunca añadas `chira_report_private` a la lista de esquemas expuestos.
2. Configura la función `chira-report` con las siguientes variables. El gateway admite solicitudes sin JWT para el flujo ciudadano. La función verifica Turnstile y comprueba el JWT contra Supabase Auth con nivel AAL2 para cada operación del panel.

| Variable | Uso |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Configuración privada del runtime de Supabase. |
| `CHIRA_REPORT_PUBLISHABLE_KEY` | La misma clave pública de staging que el navegador envía en `apikey`. |
| `CHIRA_REPORT_TURNSTILE_SECRET` | Secreto del widget. Autoriza los dominios de staging y verifica las acciones `chira_report_submit` y `chira_report_track`. El login del panel usa la configuración CAPTCHA de Supabase Auth. |
| `CHIRA_REPORT_HMAC_SECRET` | Secreto aleatorio estable de al menos 32 bytes. Se usa para derivar códigos en reintentos y seudonimizar la cuota de red. Excluirlo de los archivos públicos. |
| `CHIRA_REPORT_ALLOWED_ORIGINS` | Orígenes exactos separados por comas. Se acepta localhost explícito para pruebas. |
| `CHIRA_REPORT_TRUSTED_IP_HEADER` | Opcional. Usa un encabezado de IP de un solo valor solo si has comprobado que el gateway lo sustituye. Si falta o es inválido, se comparte una cuota conservadora. |
| `CHIRA_REPORT_PILOT_ENABLED`, `CHIRA_REPORT_STATISTICS_ENABLED` | Ambos empiezan en falso. Cada modo también requiere la bandera correspondiente de la base. |

3. Despliega únicamente la función `chira-report` en staging con la configuración de `supabase/config.toml`. En la compilación de staging configura el proyecto y la clave pública en `cloud-config.js`. Deja `communityEnabled` y `zonesEnabled` en falso. Antes de habilitar un piloto restringido, registra las cuentas autorizadas en `moderators`, `entities`, `entity_scope` y `entity_members` mediante el operador de la base. El equipo configura o usa su autenticador desde el panel. Si un alta parcial ya no tiene una clave recuperable, el operador verifica la identidad y retira ese factor desde Supabase antes de reinscribirlo.
4. Después de verificar permisos y moderación con cuentas reales de staging, el piloto requiere `chiraReportPilotEnabled` en el build de staging, `CHIRA_REPORT_PILOT_ENABLED=true` en la función y `intake_enabled=true` en la base de staging. Mantén las banderas de producción apagadas. Para una futura publicación de agregados, revisa un mes ya cerrado, habilita `stats_enabled`, ejecuta `chira_report_private.seal_month(fecha_del_primer_día_del_mes)` como propietario y habilita la salida de estadísticas de forma independiente.
5. Las cuotas se aplican antes de consultar Turnstile y antes de insertar o buscar una incidencia. Solo se guardan huellas de red diarias mediante HMAC y contadores por 15 minutos. Las ventanas antiguas se eliminan al procesar nuevas solicitudes. Verifica la configuración del gateway y prueba cuotas, rotación de secretos y respuesta ante abuso antes de abrir el registro. Define el plazo de retención de fotos y del expediente con el responsable del proyecto.

## Pruebas

- `node tests/test_chira_report_edge.mjs` valida el contrato HTTP, los permisos AAL2, las cuotas, Turnstile, el reintento y la eliminación de metadatos de un JPEG.
- `python tests/test_chira_report.py http://127.0.0.1:8852` verifica la interfaz compilada con Auth, Turnstile y el servidor interceptados. Para servirla usa `npm run build` y luego `python -m http.server 8852 --bind 127.0.0.1 -d dist`.
- `tests/test_chira_report.sql` ejecuta el ciclo de vida en PostgreSQL con roles de prueba. Se aplica la migración en una base desechable con los roles `anon`, `authenticated`, `service_role` y una tabla `auth.users(id uuid primary key)`. Después se ejecuta el archivo con `psql -v ON_ERROR_STOP=1`. El archivo revierte sus registros de prueba.

[Permisos y RLS en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Autenticación de Edge Functions](https://supabase.com/docs/guides/functions/auth) · [Validación de Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
