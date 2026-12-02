# Chira Academy · 4.27.0

## Aprendizaje y brigadas

La entrada está en Educación. `academy.html` contiene Inicio, Cursos, Mi progreso y Brigadas. Las rutas por fragmento enlazan directamente a un curso o una lección. El catálogo define tres lecciones con una actividad cada una y tres preguntas finales por curso. Se requiere acertar las tres actividades y al menos dos preguntas finales para descargar la constancia local. La evaluación se puede repetir y se conserva el mejor resultado. La constancia indica que es no oficial, carece de firma y es anónima. Los enlaces de cada curso apuntan a guías de MINSA, MINAM, INDECI, CDC Perú o los boletines regionales. La imagen ilustrativa del patio se generó para el módulo y no representa evidencia territorial.

El panel docente está en `academy-docente.html`. Un colegio puede programar por fecha una misión de patio, separación de residuos, lavado de manos o preparación ante lluvias. Registra un objetivo colectivo y la cantidad realizada, vincula una evidencia propia y valida el objetivo alcanzado. El calendario permite filtrar por mes y el tablero reconoce la primera meta validada y las tres primeras metas del equipo. El límite es de 100 registros por colegio y un registro por tipo y fecha.

## Dispositivo y sincronización

Desde Mi progreso, **Preparar sin conexión** comprueba los recursos educativos instalados por el service worker. Cada curso permite descargar una guía HTML legible sin conexión. El progreso en el dispositivo contiene identificadores de cursos, actividades completadas y mejor resultado. Conviene abrir una sesión de navegador distinta si varias personas comparten el dispositivo y desean llevar avances independientes. El historial remoto de una cuenta permanece en memoria durante su sesión. El cierre de sesión vuelve a mostrar únicamente el avance del dispositivo.

Con el piloto de sincronización habilitado, la persona inicia sesión en Mi plan y activa la sincronización desde Mi progreso. La primera acción combina el avance de ese navegador con la cuenta seleccionada. La unión de actividades y el mejor puntaje toleran repeticiones y cambios desde distintos dispositivos. Una visita abierta reintenta al volver la conexión. Si la visita se cierra antes del envío, se debe volver a activar la sincronización. Los cambios realizados localmente siguen disponibles en ese navegador.

## Configuración del piloto en Supabase

1. Verifica en un proyecto de pruebas el sistema de cuentas personales `08-registro-personal.sql` y el Portal de colegios con `04-portal-colegios.sql`, `09-colegios-mfa.sql` y `11-evidencias-verificadas.sql`. Comprueba que el bucket `colegios-evidencias` sea privado y que el portal acepte cargas verificadas.
2. Aplica `supabase/migrations/20261201180000_chira_academy.sql` mediante el flujo de migraciones del proyecto. Las tablas de Academy viven en un esquema privado con RLS. Los RPC comprueban la identidad, el alcance y las banderas del piloto. El servidor deriva el colegio del padrón y requiere AAL2. Cada edición verifica la revisión del registro.
3. Habilita solo el piloto que vas a verificar usando el SQL Editor de pruebas con una cuenta administrativa y la bandera de cliente correspondiente en `cloud-config.js`. Para sincronización se usan `sync_enabled` y `academySyncEnabled`. Para el panel se usan `school_enabled`, `academySchoolEnabled` y el `schoolPortalEnabled` existente. Estas funciones vienen apagadas en el despliegue y la base.
4. Verifica con dos cuentas personales, dos colegios autorizados, TOTP real y el dominio permitido por Turnstile. Antes de una prueba pública, valida los permisos de Storage, los flujos de alta y revocación de cuentas, la descarga y el cierre de sesión. La clave secreta de Turnstile y las credenciales de Supabase siguen en los servicios existentes. Academy no añade secretos.

Para suspender el piloto se pueden deshabilitar ambas opciones en `chira_academy_private.settings` conservando los registros. El personal docente adjunta evidencias sin nombres, rostros ni otros datos identificativos de estudiantes. Los archivos pasan por el Portal de colegios, se descargan con una sesión autorizada y quedan fuera de la caché. Academy conserva solo la referencia privada a la evidencia, el objetivo colectivo y su resultado. No hay perfiles públicos, clasificaciones individuales ni datos clínicos.

## Pruebas

- `node tests/test_academy.mjs` comprueba catálogo, rutas, evaluación y fusión.
- Tras `npm run build`, `tests/test_academy.py` prueba navegación, temas, contraste automatizado, tamaño de recursos, progreso, constancia y acceso offline en Chromium. `tests/test_academy_docente.py` usa servicios de prueba para ejercer el flujo de MFA, calendario, evidencias y sincronización con reconexión.
- `tests/test_academy.sql` ejecuta la migración en PostgreSQL 16 con cuentas y almacenamiento aislados y verifica permisos, rechazo de escrituras entre colegios, concurrencia y caducidad lógica de evidencias eliminadas. GitHub Actions ejecuta ambas familias de pruebas.

Las comprobaciones del navegador se realizaron en Chromium. La activación con cuentas, TOTP y archivos reales en un proyecto Supabase de pruebas sigue pendiente.
