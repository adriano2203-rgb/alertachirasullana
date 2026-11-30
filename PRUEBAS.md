# Resultados de pruebas de Alerta Chira

## Chira Report y migración a Cloudflare Pages 4.21.0

**Ciclo comprobado.** Pasaron 16 suites de Playwright y cuatro de Node. El artefacto compilado abre Chira Report desde Participación comunitaria. La suite de navegador usa Auth y Turnstile interceptados y recorre registro, reintento, fotografía, geolocalización, consulta, MFA, validación, derivación, atención y solución. También revisa el modo desactivado y axe en las vistas móviles recorridas.

**Base de datos y función.** PostgreSQL 16 local comprobó RLS, permisos de los roles, auditoría, cuotas, duplicados, rechazo y archivo, y supresión de grupos pequeños en un mes sellado. La función HTTP operó sobre PostgREST y PostgreSQL locales durante un ciclo con foto privada y consulta por código. En esa prueba, Auth y Turnstile se interceptaron. Las pruebas de Node comprobaron re-encodificación de JPEG sin metadatos, rechazo de coordenadas de precisión original y autorización AAL2. La comprobación de tipos de Deno pasó.

**Publicación.** Se verificó que el build de Cloudflare Pages recoge `CF_PAGES_COMMIT_SHA` para `release.json`, sirve `dist` y deja fuera código Edge, migraciones, pruebas y documentos internos. Queda pendiente verificar el sitio de producción después de la integración del PR. Chira Report y la publicación comunitaria quedan desactivados. Los ensayos con Supabase Auth, Turnstile y entidades reales corresponden a staging. [Configuración](CHIRA_REPORT.md)

## Chira Intelligence 4.20.0

**Superadas.** La batería local pasó 15 suites de Playwright y tres suites de Node. La suite del módulo verificó filtros, comparaciones, ceros y semanas sin dato, exportaciones de epidemiología e inundación, carga y actualización meteorológica periódica, fallo del proveedor, borrado de caché al retirar el permiso y recarga sin conexión mediante service worker. También verificó anchos de 320, 390, 768 y 1440 px y reglas de axe hasta WCAG 2.2 AA en los estados y temas recorridos. La publicación local, la sintaxis y la validación del catálogo pasaron.

**Consulta real.** La API de Open-Meteo devolvió siete días en la zona America/Lima para los ocho puntos distritales. Chromium cargó el pronóstico real de Sullana con el permiso activado. Los totales transcritos del cuadro 62 del plan municipal coinciden con las cifras generales de personas y viviendas del documento. [Plan municipal](https://sigrid.cenepred.gob.pe/sigridv3/documento/21359)

**Limitaciones.** Las fichas de descarga de dengue y zoonosis respondieron 403 en la comprobación directa. Los cortes epidemiológicos y registros ambientales incorporados requieren revisión editorial para actualizarse. Quedan pendientes el despliegue en Netlify y las verificaciones en dispositivos y lectores de pantalla físicos. [Fuentes, cobertura y actualización](INTELIGENCIA.md)

## Rediseño 4.19.0

**Verificaciones locales.** Playwright en Chromium cubrió la portada, los cinco espacios, las siete rutas interiores anteriores y las páginas independientes. Se comprobaron el foco del menú móvil, Escape, retroceso desde el reporte abierto, acceso al reporte con el mapa bloqueado, selección de zona, navegación con movimiento reducido y ausencia de desbordamiento a 320, 390, 768 y 1440 px. Las nueve páginas independientes se comprobaron a 320 px con tema claro y oscuro.

Axe verificó con reglas WCAG hasta 2.2 AA la portada y los cinco espacios en ambos temas, así como las herramientas públicas en oscuro a 390 px. También se comprobó la semántica del menú móvil abierto. La batería anterior cubre alertas inmediatas y resultados educativos, mapa y pronóstico, cuenta y portal con proveedores simulados, moderación, privacidad, persistencia y navegación sin conexión. El resultado final fue **14 suites de Playwright superadas**. También pasaron la sintaxis, el build de publicación, las guías traducidas y las dos suites de Node.

**Correcciones durante la verificación.** Se ajustaron colores de texto y botones en oscuro, la semántica del diálogo de navegación y los selectores de foco y estado en las pruebas de privacidad. La comprobación de reporte directo incluye el cierre del diálogo al regresar al espacio anterior con el historial del navegador.

**Pendientes.** Publicación en Netlify, flujos reales con Supabase y Turnstile, lectores de pantalla y dispositivos iOS y Android físicos. Las pruebas de axe cubren los estados recorridos por las suites.

## Consolidación 4.18.0

### Pruebas automatizadas

Con Node 24 y Python 3.12, instala las dependencias y ejecuta el build publicado. Chromium se detecta desde el sistema o usa la instalación de Playwright. `CHIRA_CHROMIUM` permite indicar otra ruta.

```sh
npm ci
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
npm run test:syntax
npm run build
python scripts/generar-salud-facil.py --check
node tests/test_edge_contracts.mjs
node tests/test_publicacion.mjs
python -m http.server 8822 -d dist
```

En otra terminal ejecuta `for file in tests/test_*.py; do python "$file" http://127.0.0.1:8822 || break; done`. GitHub Actions ejecuta los mismos controles en cada cambio.

| Bloque | Verificación |
| --- | --- |
| Persistencia en navegador | Dos pestañas con reportes distintos. Exportación, recarga y restauración de 301 actividades. Reportes y actividades preservan su clave anterior. |
| Privacidad | Ausencia de escritura de seguimiento en LocalStorage y SessionStorage. Copias cifradas, recuperación con contraseña correcta, rechazo con otra contraseña y recuperación explícita de historial anterior. |
| Offline | El núcleo excluye audios y configuración de nube. La guía abre sin conexión tras la primera carga del núcleo. Los audios preparados reproducen solicitudes de rango. |
| WCAG | axe-core en 8 vistas, a 390 y 1440 px, con etiquetas WCAG hasta 2.2 AA. La batería existente incluye navegación, foco, diálogos, movimiento reducido y anchos de 320 a 1440 px. |
| Contratos Edge | Solicitudes sintéticas con proveedor simulado para verificar validación de JSON, reto, autenticación y tamaño real del archivo. |
| Publicación | Build de Netlify en copia aislada. Inclusión de archivos públicos y bloqueo de una credencial ficticia y de un registro de prueba usado como fuente pública. |

Resultado final local: **13 suites de Playwright superadas**. También se aprobaron la sintaxis, la compilación, la comprobación de las guías generadas y los dos contratos de Node. Los resultados internos de las suites fueron 72/72 casos locales, 70/70 de interfaz y 9/9 con el servicio comunitario simulado.

Durante la implementación fallaron el selector anterior de Barrio, la espera del audio y del control del service worker, y el nombre accesible de la marca de escritorio. Se corrigieron sus causas. Los reintentos de Barrio y consolidación pasaron con el artefacto final. El dominio público seguía sirviendo la revisión anterior del portal durante esta comprobación.

### Pendientes de operación y verificación

- Despliegue real de `dist` y de las funciones Edge, verificación de `/release.json` y prueba de actualización desde un service worker anterior en el dominio.
- Supabase con dos colegios, dos cuentas personales y una cuenta administradora con AAL2. Incluye pruebas de recuperación y verificación de configuración de Turnstile. [Configuración de publicación](LEEME.md#compilar-y-publicar-en-netlify)
- Lector de pantalla, zoom, teclado y dispositivos iOS y Android físicos. axe acredita exclusivamente los estados explorados. Rendimiento con red lenta y datos reales de campo.
- Identificación del responsable de privacidad y revisión sanitaria/editorial acordadas en la hoja de ruta.
- En el navegador, el historial de versiones anteriores permanece reservado hasta pulsar **Recuperar seguimiento anterior**. El control lo pasa a memoria y retira las claves antiguas. La coordinación entre pestañas se verificó con Web Locks. En motores sin esa API se utiliza relectura y la garantía de exclusión entre pestañas queda pendiente.

Fecha: 21 de noviembre de 2026.

- **71/71 comprobaciones de HTML/JS/interfaz y persistencia simulada aprobadas.** Incluyen 6 anchuras × 8 módulos, calculadora comparativa, alarmas, consentimiento, escape HTML, guardado, reinicio simulado, importación con ID remoto, borrado condicionado y fallos forzados de localStorage.
- **9/9 comprobaciones con backend simulado aprobadas.** Incluyen no envío sin permiso, cola pendiente, solicitud manual de autenticación, envío idempotente simulado, borrado remoto fallido/con éxito y cierre de sesión.
- Sintaxis JavaScript (`node --check`), manifiesto JSON, Netlify TOML y unicidad de IDs: correctas.
- **Limitación clave:** debido a las restricciones de Chromium de este entorno, las pruebas usaron HTML inyectado en `about:blank` y almacenamiento `localStorage` simulado. NO se ha comprobado Netlify HTTPS, datos persistidos en un navegador real de producción ni Supabase auténtico.
- **No se han ejecutado pruebas RLS en PostgreSQL** ni pruebas A→B entre dos sesiones reales. Existe el script `tests/remote_staging.mjs` para un proyecto de staging con JWT de dos cuentas, además de `supabase/03-verificacion-permisos.sql`.
- **No validado clínicamente**: el sistema solo calcula índices educativos y no detecta enfermedades.

## Dictamen

**Se puede probar y publicar la versión educativa con comunidad desactivada**, sujeto a comprobación de Netlify y revisión del contenido y de la privacidad visibles. **No se aprueba el lanzamiento comunitario** hasta completar los pasos obligatorios de `LANZAMIENTO.md` y repetir una auditoría con backend real.
