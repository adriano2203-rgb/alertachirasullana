# Chira Connect · 4.26.0

Chira Connect es el espacio institucional de Alerta Chira Sullana. El panorama público usa los ocho límites distritales del catálogo de Chira Atlas. Los datos, formularios y reportes institucionales se habilitan para cuentas autorizadas.

## Espacios de trabajo

| Espacio | Funciones |
| --- | --- |
| Municipal | Bandeja de incidencias autorizadas, cambios de estado, intervenciones, campañas, informes e indicadores de las incidencias asignadas. Puede registrar un folio o acta de resolución y adjuntar el enlace oficial del documento publicado. |
| Sanitario | Campañas preventivas, comunicados internos e informes por distrito. Puede coordinar incidencias ambientales cuando exista una entidad enlazada y la cuenta tenga acceso en Chira Report. |
| Educativo | Actividades educativas, campañas y registro de informes. El Portal de colegios conserva sus cuentas autorizadas, su almacenamiento y sus políticas de evidencias. |
| Investigador | Cortes mensuales sellados de Chira Report por distrito autorizado, con exportación CSV. Los grupos menores de cinco no se incluyen. |

La agenda y los comunicados de Connect se mantienen internos. Las publicaciones públicas se gestionan en los módulos originales. Connect registra actas por folio y, cuando existe, el enlace en un dominio oficial \`gob.pe\`. Las fotografías y evidencias originales de incidencias permanecen en Chira Report. Los registros sanitarios son para coordinación preventiva y estadísticas agregadas.

## Roles y autorización

| Rol | Alcance |
| --- | --- |
| Ciudadano | Panorama público y acceso a las herramientas ciudadanas existentes. |
| Moderador | Incidencias autorizadas por territorio dentro del equipo de plataforma. Las operaciones requieren además la membresía de moderación de Chira Report. |
| Representante municipal | Recursos municipales y bandeja autorizada de la entidad, dentro de sus distritos. |
| Representante sanitario | Recursos sanitarios internos. La bandeja exige además la membresía operativa que corresponda. |
| Representante educativo | Agenda e informes educativos del espacio y territorio asignados. |
| Investigador | Indicadores agregados en los distritos asignados. |
| Administrador institucional | Gestiona membresías dentro de su propio espacio y territorio. Puede operar los recursos del tipo de institución y los derechos de Chira Report que tenga asignados. |
| Administrador general | Crea y suspende organizaciones y gestiona membresías. El acceso operativo a recursos requiere una membresía institucional explícita. |

La migración usa un esquema privado con RLS y acceso directo revocado. Cada RPC exige una cuenta confirmada de Supabase Auth y \`aal2\` para leer o escribir recursos. El servidor obtiene la identidad de \`auth.uid()\`. Usa las membresías persistidas y la intersección entre ambos alcances territoriales. Un cambio en los metadatos de usuario carece de efecto sobre el rol. Se valida de nuevo el recurso vinculado a una incidencia cuando se consulta o modifica un registro.

La interfaz reutiliza la fábrica de cliente de colegios y Chira Report. Cada portal mantiene su sesión institucional temporal. Connect reutiliza el factor de autenticación de la cuenta cuando existe y usa el enrolamiento TOTP de Supabase para cuentas autorizadas que aún no tienen uno. Los tokens institucionales se mantienen en memoria. La ruta evita el precaché del HTML y limpia las vistas al cerrar sesión o salir de la página.

El estado de las incidencias y su auditoría se actualizan mediante la función existente de Chira Report. El folio de resolución se registra en la misma transacción. La bandeja verifica en simultáneo el rol, la entidad, el distrito y la asignación. Los registros de agenda tienen una revisión para impedir que una edición obsoleta sobrescriba un cambio concurrente. La auditoría de Connect conserva actor, organización, recurso, acción y fecha. El tablero devuelve un resumen limitado de esa actividad.

## Puesta en marcha

1. Aplica Chira Report y Chira Alerts según el orden del repositorio. A continuación aplica \`20261201170000_chira_connect.sql\` en un entorno Supabase aislado. La migración deja \`chira_connect_private.settings.enabled\` en \`false\`. El sitio requiere también \`chiraConnectEnabled\` con valor \`true\`.
2. Crea o verifica las identidades desde el Supabase Auth existente. Para iniciar el piloto, vincula al primer administrador general insertando el UUID de esa cuenta confirmada en \`chira_connect_private.general_admins\` mediante el operador de base de datos. Comprueba su factor MFA. El rol general se aprovisiona fuera de la interfaz.
3. En el entorno autorizado, habilita ambos controles y valida el acceso con al menos dos cuentas de instituciones distintas. Crea las organizaciones y sus distritos desde **Equipo y permisos**. Las organizaciones nuevas pueden quedar inactivas durante el aprovisionamiento. Los miembros reciben su rol y sus distritos mediante una cuenta ya confirmada.
4. Para conectar una municipalidad o establecimiento sanitario a Chira Report, el operador asigna a \`organizations.report_entity\` el UUID de su entidad activa en Chira Report. La misma cuenta debe estar vinculada a esa entidad en \`entity_members\` y el distrito debe estar en \`entity_scope\`. Comprueba también los controles del piloto de Chira Report antes de habilitar sus operaciones.
5. Verifica cierre de sesión, revocación, cambios de territorio, personal administrador y acceso al módulo escolar. Conserva desactivada la activación productiva hasta completar el piloto.

No se necesitan claves de servicio en Cloudflare ni una Edge Function adicional. Las funciones existentes conservan sus permisos. Supabase Data API entrega las RPC de Connect al rol autenticado con las concesiones explícitas de la migración.

## Verificaciones

- Las pruebas SQL instalan la migración sobre PostgreSQL 16 y comprueban los ocho roles, MFA, cuenta confirmada, aislamiento entre organizaciones que comparten distrito, límites de recursos, transición y evidencia, revocación y supresión de grupos pequeños.
- Una prueba local de PostgREST comprueba las RPC mediante JWT de prueba firmados. Los controles del frontend se verifican en Playwright con una interfaz Auth/RPC aislada.
- Playwright valida cartografía pública real, teclado, foco, botones, cambio de tema y reflujo a 320, 390, 768 y 1440 px. Las capturas públicas usan datos cartográficos del catálogo y mantienen los accesos de producción sin habilitar.
- La convocatoria y la aprobación de organizaciones reales, así como el inicio de sesión con cuentas del piloto Supabase, quedan para la activación acordada.
