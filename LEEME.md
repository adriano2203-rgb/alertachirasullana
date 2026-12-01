# Alerta Chira 4.21 · Chira Report

[Mi plan de salud y cuentas personales](SALUD.md#mi-plan-de-salud) · [Administrar avisos de salud](SALUD.md#avisos-vigentes-por-distrito) · [Administrar privacidad y términos](PRIVACIDAD.md) · [Salud fácil](SALUD.md#salud-fácil) · [Mapa y moderación de zonas](ZONAS.md) · [Configurar el portal privado de colegios](PORTAL_COLEGIOS.md) · [Mantener la Guía del barrio](GUIA_DEL_BARRIO.md)

Inicio organiza atención, orientación, clima, territorio y avisos en paneles. Usa la barra lateral, los accesos móviles o la búsqueda global para localizar las herramientas de los cinco espacios. [Chira Atlas](CHIRA_ATLAS.md) reúne capas cartográficas, filtros y fuentes de la provincia. La calculadora y las rutas de las herramientas siguen disponibles. El selector Tema aplica el modo claro, oscuro o del sistema en todo el sitio. La publicación gratuita educativa no requiere comprar un dominio. Su módulo comunitario está **DESACTIVADO** hasta completar una configuración auténtica, pruebas RLS y políticas de privacidad.

Chira Intelligence reúne vigilancia oficial, pronóstico y fuentes ambientales en Inteligencia territorial. [Fuentes y configuración](INTELIGENCIA.md)

Chira Report añade seguimiento por código, moderación y evidencia opcional. La publicación comunitaria permanece apagada. [Configuración y permisos](CHIRA_REPORT.md)

## Compilar y publicar mediante GitHub y Cloudflare Pages

1. Trabaja en una rama y abre un pull request hacia `main`. En la revisión local ejecuta `npm ci` y `npm run build`. Para ver el resultado sirve `dist` con `python -m http.server 8822 -d dist`.
2. El proyecto Pages `alertachirasullana` usa el repositorio de GitHub, la rama de producción `main`, la raíz del repositorio como directorio de origen, `npm run build` y `dist` como salida. `wrangler.toml` documenta la configuración del proyecto. El artefacto incluye `_headers` y su catálogo offline.
3. En la vista previa del PR comprueba Inicio, los módulos y las cabeceras. Tras integrar el PR, comprueba que `/release.json` de producción indique la versión y el commit de `main`. Pages aporta `CF_PAGES_COMMIT_SHA`; CI usa `GITHUB_SHA`.
4. Para comprobar un service worker nuevo, cierra las pestañas de la revisión anterior y vuelve a abrir el sitio. Si una revisión deja de funcionar, usa el rollback de Pages o integra una reversión en GitHub.

[Producción](https://alertachirasullana.pages.dev) · [Builds de Pages](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Cabeceras de Pages](https://developers.cloudflare.com/pages/configuration/headers/)

### Supabase y datos de publicación

- En `cloud-config.js` coloca únicamente URL del proyecto, clave publicable/anon y clave pública de Turnstile. Las claves de servicio y de verificación se administran en Supabase o Cloudflare según su finalidad. El build rechaza credenciales privadas reconocibles en archivos públicos.
- Antes de aceptar tráfico real con las funciones Edge actualizadas, despliega `cuenta-personal` y `colegio-evidencia` en un proyecto de pruebas. Revisa los valores de entorno de Supabase `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y, para evidencias, `SUPABASE_ANON_KEY`. Las funciones usan `https://alertachirasullana.pages.dev` por defecto. Configura `CHIRA_SITE_ORIGIN` en las funciones de staging para comprobar su propio origen. Comprueba también el sitio y los retornos autorizados de Supabase Auth. La clave de Turnstile del navegador debe pertenecer al dominio y su secreto se configura en Auth.
- Verifica las políticas, incluida la gestión del registro general de Supabase, en staging antes de decidir cambios de proveedores o del alta nativa. Prueba acceso administrativo AAL2, recuperación, un colegio frente a otro y dos cuentas personales antes de confirmar su operación pública.
- Mantén las banderas de reportes y zonas según las pruebas de lanzamiento. Las pruebas automatizadas usan identidades y contenido sintéticos aislados. Los avisos públicos requieren fuente y revisión editorial.

## Archivos importantes

- `index.html`, `styles.css`, `app.js`: aplicación.
- `ecosistemas.js` define los espacios y sus herramientas.
- `tema.js` y `tema.css` implementan el selector y la paleta de cada tema.
- `cloud-config.js`, `cloud.js`: integración comunitaria opcional e inactiva inicialmente.
- `supabase/01-esquema.sql`: esquema y RLS (staging antes de producción).
- `supabase/02-consultas-operativas.sql`: moderación manual sin acceso público.
- `supabase/03-verificacion-permisos.sql`: inspección SQL de privilegios.
- `privacidad.html`: límites del tratamiento; **requiere completar datos del responsable antes de habilitar comunidad**.
- `LANZAMIENTO.md`: pasos de aprobación obligatorios.
- `tests/test_local.py`: pruebas de persistencia/interfaz en Chromium.
- `tests/remote_staging.mjs`: prueba RLS por API para identidades reales en staging (NO ejecutada sin credenciales).
- `sw.js`, `manifest.json`, iconos: PWA.
- `_headers` y `wrangler.toml` configuran el artefacto para Cloudflare Pages.

## Notas

La calculadora muestra porcentajes de coincidencia educativa, no probabilidad individual de infección. No se almacenan automáticamente las respuestas de evaluación. Reportes ambientales locales no se comparten entre dispositivos. Aun cuando se configure Supabase, los reportes requieren autorización, CAPTCHA para sesión nueva y moderación humana. Situación sanitaria enlaza a las publicaciones oficiales y muestra un corte histórico identificado por semana y fecha.

## Documentación y fuentes

- Supabase Auth CAPTCHA: https://supabase.com/docs/guides/auth/auth-captcha
- Supabase Anonymous Sign-Ins: https://supabase.com/docs/guides/auth/auth-anonymous
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Normativa de protección de datos personales (Perú): Ley 29733 y D. S. 016-2024-JUS.

**Estado:** apto para pruebas y publicación educativa con comunidad apagada. Pendiente aprobación para envío remoto comunitario.


## Mejora de diseño 4.2 (Emil Kowalski)

Se aplicaron criterios públicos del repositorio de skills de Emil Kowalski al frontend. Las skills son instrucciones para agentes, no scripts necesarios en el servidor. Para saber qué se aplicó o cómo instalar las originales en el entorno de programación, consulta `EMIL_SKILLS.md`, `AGENTS.md`, `DESIGN.md`. La versión para Cloudflare Pages **no requiere instalar npx ni la colección de skills**.
