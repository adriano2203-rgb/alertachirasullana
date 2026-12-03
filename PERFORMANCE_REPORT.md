# Rendimiento de Chira Lite 4.29.0

Medición de laboratorio con el artefacto base 4.28.0 (revisión `6ca491c`) y el nuevo 4.29.0, servidos por HTTP local con caché fría en cada contexto. Se midió la misma portada. La prueba no representa mediciones de usuarios ni incluye la compresión del CDN de Cloudflare Pages.

## Lighthouse 13.0.1

Configuración móvil simulada de Lighthouse, con CPU 4× más lenta, RTT de referencia de 150 ms y ancho de banda de referencia de 1.638 kbps. Una ejecución por página, con bytes decimales redondeados al kB más cercano.

| Página | Rendimiento | Accesibilidad | LCP | TBT | CLS | Bytes transferidos | Solicitudes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4.28 Estándar | 89 | 100 | 3,39 s | 20 ms | 0,037 | 670 kB | 40 |
| 4.29 Estándar | 84 | 100 | 3,84 s | 59 ms | 0,037 | 649 kB | 39 |
| 4.29 Lite | 88 | 100 | 3,48 s | 0 ms | 0,037 | 422 kB | 33 |
| Centro de descargas | 95 | 100 | 1,47 s | 239 ms | 0,006 | 41 kB | 11 |

La transferencia de la portada Lite cae un 37% frente a la base en esta ejecución. El LCP de la portada no alcanzó 2,5 s en Lighthouse y la versión estándar registró un LCP mayor en esta muestra.

## Playwright y Chrome DevTools Protocol

Móvil emulado de 390 × 844. 4G restringida a 190 KiB/s de bajada y 150 ms de latencia. 3G a 50 KiB/s y 400 ms. Ambos perfiles con CPU 4× más lenta. Se sumó `transferSize` del documento y recursos observados hasta que el service worker estuvo listo. El arranque del worker se mide por separado en bytes decodificados, para evitar sumarlo de nuevo como tráfico. Una ejecución por modo y perfil.

| Perfil | Versión y modo | LCP | CLS | Transferencia | Solicitudes | Heap JS observado |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Directa | 4.28 Estándar | 0,17 s | 0,000 | 662 kB | 37 | 4,52 MB |
| Directa | 4.29 Estándar | 0,12 s | 0,000 | 652 kB | 36 | 4,26 MB |
| Directa | 4.29 Lite | 0,12 s | 0,000 | 413 kB | 30 | 3,04 MB |
| 4G | 4.28 Estándar | 1,79 s | 0,014 | 657 kB | 37 | 3,98 MB |
| 4G | 4.29 Estándar | 1,72 s | 0,037 | 464 kB | 32 | 3,48 MB |
| 4G | 4.29 Lite | 1,65 s | 0,037 | 413 kB | 30 | 2,78 MB |
| 3G | 4.28 Estándar | 6,95 s | 0,037 | 558 kB | 37 | 3,60 MB |
| 3G | 4.29 Estándar | 6,79 s | 0,037 | 464 kB | 32 | 2,77 MB |
| 3G | 4.29 Lite | 6,91 s | 0,037 | 413 kB | 30 | 2,77 MB |

Al variar la red, también cambia qué imágenes diferidas se solicitan antes de que termine la observación. En este escenario, Lite baja la transferencia frente a 4.28 un 37% en 4G y un 26% en 3G. El caché inicial pasó de 121 archivos y 1.873.032 bytes decodificados a 44 archivos y 526.072 bytes. El heap medido corresponde al documento de Chromium después de abrir la evaluación, con posibilidad de variación según el recolector de basura.

CLS quedó por debajo de 0,1. Un clic de prueba a la evaluación registró entre 16 y 24 ms en estas ejecuciones. El objetivo de INP de 200 ms requiere mediciones de campo. La latencia observada en 3G sigue por encima del objetivo de LCP.

## Chira Core 4.31.0

Prueba móvil de laboratorio, Chromium con Lighthouse, escenario simulado por defecto y servidor HTTP estático local. Una ejecución por versión, caché fría. El servidor local no reproduce la compresión ni la latencia de Pages. El elemento LCP de referencia fue el título principal.

| Medida | 4.30.0 | 4.31.0 |
|---|---:|---:|
| Rendimiento Lighthouse | 84 | 85 |
| Accesibilidad automática | 100 | 100 |
| LCP | 3,78 s | 3,76 s |
| CLS | 0,037 | 0,037 |
| Tiempo total bloqueado | 92,5 ms | 84 ms |
| Bytes transferidos por la página | 649 342 | 559 651 |

El resumen provincial se genera desde la geometría original en la compilación y pesa 8 372 bytes frente a 98 KB de cartografía detallada. Esta última sigue disponible para el análisis GIS. La portada carga las hojas de estilos en una solicitud. Lite mantiene la carga voluntaria de cartografía. La diferencia pequeña de LCP está dentro de la variabilidad de una ejecución. Sigue pendiente el objetivo de 2,5 s. El cumplimiento de INP de 200 ms al percentil 75 requiere mediciones reales de usuarios.
