# Verificación de Chira Core

Base de comparación 4.30.0, entrega 4.31.0. Ejecución local del build servido por HTTP, comprobaciones de Pages por HTTPS y pruebas automatizadas de la rama.

| Comprobación | Resultado y alcance |
|---|---|
| Endpoint real de Sentinel | El despliegue diagnóstico devolvió 503 en la petición al proveedor. Con redirección manual, el endpoint devolvió 200 y ocho distritos. Se verificó también el endpoint de la rama de consolidación |
| Meteorología real | Open-Meteo entregó 73 intervalos que incluyen el pasado y siete días. Un navegador en la vista de Pages autorizó el servicio, mostró 24 y 48 intervalos futuros y recibió temperatura y hora del modelo al seleccionar sucesivamente los ocho distritos |
| Fallos y datos parciales | Fixtures locales cubren lluvia actual, lluvia futura, cero, valores faltantes, muestra antigua, rechazo de redirección, caducidad, esquema inválido, exceso de tamaño y proveedor sin respuesta |
| GIS y privacidad | Chromium ejercitó arrastre y pinza de dos dedos emulados, zoom, teclas de dirección, selección por distrito, filtros, capas, pantalla completa, ubicación concedida y denegada. Connect y Atlas Lite retuvieron las teselas antes de la autorización. El test de Core también pasó en Pages |
| Experiencia pública | Capturas de once pantallas por tema a 390 y 1366 px, antes y después. Barrido a 320, 390, 768, 1366 y 1920 px. Cero desbordamientos horizontales del documento en las 110 combinaciones finales. Axe se ejecutó en las regresiones de los módulos |
| Lite y Open | Descargas, cuota, retirada de paquetes, reconexión, funcionamiento offline, archivo, tablas, exportación y búsqueda documental pasaron con Chromium |
| Autenticación, MFA y permisos | Flujo de acceso, sesión, TOTP y autorización con respuestas controladas en navegador. RLS activa en 11/11 tablas públicas según consulta real de metadatos. El trabajo PostgreSQL ejecutó las migraciones y pruebas aisladas de Report, Alerts, Connect y Academy |
| Sugerencias | Descarga real del archivo local, sin recepción remota |
| Publicación | npm run build, revisión de sintaxis, prueba de material privado excluido del artefacto, traducciones y git diff --check |

El primer CI falló al buscar el antiguo nombre del enlace a Chira 360. La regresión se actualizó para entrar por «Abrir perfil distrital» y seguir comprobando el perfil y los ocho distritos. En local pasaron los 28 programas Python, los 12 programas Node y las tres comprobaciones adicionales del barrido.

## Pendientes de prueba externa

Autenticación interactiva con Turnstile y alta/verificación MFA mediante un usuario institucional real de ensayo en el despliegue final. Prueba en iOS y Android físicos con lector de pantalla y gestos multitáctiles. INP de campo y distribución de tiempos de carga en redes de Sullana. Contrato de distribución y verificación continua de cobertura radial. Los fixtures permiten reproducir fallos y no acreditan disponibilidad de estos servicios.

[Comparativa visual](docs/core/comparacion.jpg) · [Comparativa de laboratorio](PERFORMANCE_REPORT.md) · [Ejecuciones del PR](https://github.com/adriano2203-rgb/alertachirasullana/pull/12/checks).
