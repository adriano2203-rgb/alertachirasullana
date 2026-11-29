# Alerta Chira 4.15 · Cuentas personales

[Mi plan de salud y cuentas personales](SALUD.md#mi-plan-de-salud) · [Administrar avisos de salud](SALUD.md#avisos-vigentes-por-distrito) · [Administrar privacidad y términos](PRIVACIDAD.md) · [Salud fácil](SALUD.md#salud-fácil) · [Mapa y moderación de zonas](ZONAS.md) · [Configurar el portal privado de colegios](PORTAL_COLEGIOS.md) · [Mantener la Guía del barrio](GUIA_DEL_BARRIO.md)

Esta entrega conserva el diseño y la calculadora de la V2/V3 y corrige los fallos de la auditoría de la V4. La publicación gratuita educativa no requiere comprar un dominio. Su módulo comunitario está **DESACTIVADO** hasta completar una configuración auténtica, pruebas RLS y políticas de privacidad.

## Instalación en Netlify

Sube esta carpeta (donde están `index.html` y `netlify.toml`) como deploy manual. No subas el ZIP sin descomprimir a una carpeta incorrecta. Si usas GitHub, configura la carpeta raíz como carpeta de publicación. No uses `service_role`, `sb_secret_...` ni otro secreto en el frontend.

## Archivos importantes

- `index.html`, `styles.css`, `app.js`: aplicación.
- `cloud-config.js`, `cloud.js`: integración comunitaria opcional e inactiva inicialmente.
- `supabase/01-esquema.sql`: esquema y RLS (staging antes de producción).
- `supabase/02-consultas-operativas.sql`: moderación manual sin acceso público.
- `supabase/03-verificacion-permisos.sql`: inspección SQL de privilegios.
- `privacidad.html`: límites del tratamiento; **requiere completar datos del responsable antes de habilitar comunidad**.
- `LANZAMIENTO.md`: pasos de aprobación obligatorios.
- `tests/test_local.py`: pruebas de persistencia/interfaz en Chromium.
- `tests/remote_staging.mjs`: prueba RLS por API para identidades reales en staging (NO ejecutada sin credenciales).
- `sw.js`, `manifest.json`, iconos: PWA.
- `_headers`: encabezados de seguridad para despliegue manual en Netlify; `netlify.toml` para Git/deploys compatibles.

## Notas

La calculadora muestra porcentajes de coincidencia educativa, no probabilidad individual de infección. No se almacenan automáticamente las respuestas de evaluación. Reportes ambientales locales no se comparten entre dispositivos. Aun cuando se configure Supabase, los reportes requieren autorización, CAPTCHA para sesión nueva y moderación humana. Situación sanitaria enlaza a las publicaciones oficiales y muestra un corte histórico identificado por semana y fecha.

## Documentación y fuentes

- Supabase Auth CAPTCHA: https://supabase.com/docs/guides/auth/auth-captcha
- Supabase Anonymous Sign-Ins: https://supabase.com/docs/guides/auth/auth-anonymous
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Netlify headers: https://docs.netlify.com/manage/routing/headers/
- Normativa de protección de datos personales (Perú): Ley 29733 y D. S. 016-2024-JUS.

**Estado:** apto para pruebas y publicación educativa con comunidad apagada. Pendiente aprobación para envío remoto comunitario.


## Mejora de diseño 4.2 (Emil Kowalski)

Se aplicaron criterios públicos del repositorio de skills de Emil Kowalski al frontend. Las skills son instrucciones para agentes, no scripts necesarios en el servidor. Para saber qué se aplicó o cómo instalar las originales en el entorno de programación, consulta `EMIL_SKILLS.md`, `AGENTS.md`, `DESIGN.md`. La versión para Netlify **no requiere instalar npx ni la colección de skills**.
