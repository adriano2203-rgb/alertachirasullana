# Plan de lanzamiento coherente — Alerta Chira 4.1

## Decisión de lanzamiento

**APTO TÉCNICAMENTE PARA STAGING Y DIFUSIÓN EDUCATIVA LIMITADA, CON COMUNIDAD DESACTIVADA.**
**NO APROBADO para captación comunitaria pública ni como sistema sanitario.** Las reglas y UI no reemplazan pruebas reales de Supabase ni revisión clínica y legal.

## 1. Qué se corrigió

- Guardado de reportes, seguimiento y brigadas: no hay confirmación de éxito si falla la escritura de `localStorage`; el modal no se cierra y el estado visible no cambia.
- Importación: conserva `cloudId` UUID válido (sin certificar su pertenencia); no reenvía observaciones pendientes importadas ni borra una referencia por accidente; el estado remoto solo puede confirmarse desde la sesión original.
- Borrado global: consulta borrado remoto con sesión original cuando comunidad esté habilitada, verifica cero filas propias y cierra la sesión antes de eliminar datos del navegador; si falla, detiene el borrado y muestra error.
- Comunidad desactivada por defecto: no se guardan promesas de envío futuro sin servicio, y no se crea una identidad automáticamente.
- Sesiones nuevas: Turnstile exigido en UI (hay que activar y configurar CAPTCHA en Supabase Auth). Sin verificación, el envío no empieza.
- Dependencia Supabase con versión fijada; Leaflet ya estaba fijado y tenía integridad SRI. CSP con permisos mínimos adicionales para Turnstile.
- Bitácora de moderación y scripts de revisión; los datos publicados son solo categorías, distritos, fecha y coordenadas generalizadas (máximo 200 últimos).
- Indicación de fuentes y ausencia de casos oficiales. Ningún dato sanitario personal se envía a Supabase.

## 2. Cómo publicar un sitio educativo sin backend

1. Mantén `communityEnabled: false` en `cloud-config.js` (así se entrega).
2. Integra el cambio mediante un pull request de GitHub. Cloudflare Pages compila `main` con `npm run build` y publica `dist`.
3. Comprueba en `https://alertachirasullana.pages.dev` que funcionan navegación, calculadora, guardado local, restauración, mapa, clima y páginas de privacidad.
4. Comprueba en navegador móvil, con y sin red, y que los porcentajes NO se interpreten como diagnósticos.
5. No promociones aún vigilancia oficial, atención médica, reportes públicos en vivo ni acceso a historiales de otros usuarios.

## 3. Para habilitar comunidad real (bloqueadores obligatorios)

- [ ] Configurar un **proyecto Supabase de staging** y uno de producción distinto; ejecutar `supabase/01-esquema.sql`.
- [ ] Activar `Allow anonymous sign-ins` en Supabase Auth y **CAPTCHA Turnstile** del servidor; añadir las claves de sitio (pública) y de verificación (solo en Supabase Dashboard).
- [ ] Configurar URL de Supabase, `sb_publishable_...`, `turnstileSiteKey` y cambiar `communityEnabled` a `true` SOLO después de aprobar todas las pruebas.
- [ ] Ejecutar `supabase/03-verificacion-permisos.sql` y la prueba de dos identidades (A, B y rol sin sesión): A crea, B no puede ver ni borrar A, nadie salvo moderador puede aprobar, la RPC devuelve solo aprobados minimizados.
- [ ] Probar inserción A, idempotencia al reintentar, conexión interrumpida, borrado A, botón borrar todos, recuperación de copia del mismo navegador, cierre de sesión, denegación en otro navegador.
- [ ] Probar la moderación real con SQL Editor usando `supabase/02-consultas-operativas.sql`; designar moderadores, horario y procedimientos; comprobar bitácora.
- [ ] Establecer mecanismos adicionales de rate limiting, supervisión de abuso, alertas de costos y cuotas de Auth; el límite de 10/identidad NO detiene identidades masivas.
- [ ] Identificar responsable de datos y canal de privacidad visible, política jurídica revisada (Ley 29733 y DS 016-2024-JUS), consentimientos y plazos de eliminación; revisar menores.
- [ ] Verificar API, encabezados CSP, credenciales, PWA, permisos de geolocalización y accesibilidad en Cloudflare Pages bajo HTTPS con dispositivos reales.
- [ ] Validar con profesionales de salud textos y señales de alarma; conservar los porcentajes como **educativos/no diagnósticos** hasta que exista validación científica.
- [ ] Respaldar Postgres/Storage, probar recuperación y revocación, definir conservación de reportes; la consulta pública muestra solo los 200 últimos reportes.
- [ ] Realizar una segunda auditoría independiente y documentar evidencias de pruebas **reales**, no simuladas.

## 4. Resumen técnico

- Cloudflare Pages aloja HTML, CSS, JavaScript estático y PWA.
- `localStorage` conserva registros en **un dispositivo**; su disponibilidad no está garantizada (modo privado/cuota/borrado de datos).
- Supabase es opcional y se usa solo para observaciones ambientales autorizadas. **No hay backend conectado ni servicio remoto disponible en este ZIP**.
- Las ubicaciones de cabeceras distritales son marcadores de referencia y no focos de enfermedad. Los reportes sin coordenadas no tienen marcador.
- Open-Meteo es un proveedor de clima, **no de datos epidemiológicos**.

## 5. Criterio de salida

Si falla cualquier prueba de persistencia, aislamiento RLS, eliminación, moderación, control de abuso, privacidad o salud, dejar `communityEnabled:false`. Un sitio educativo no equivale a una plataforma comunitaria certificada.
