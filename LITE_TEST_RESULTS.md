# Validación de Chira Lite 4.29.0

## Comprobaciones con Playwright

- Preferencia persistente y acceso directo Lite. Solicitudes de portada sin fuentes web, WebP decorativo, audios ni motor de mapas en la vista ligera.
- Centro de descargas a 320, 390, 768, 1366 y 1920 px. Axe en tema claro y oscuro, con pruebas de foco y desplazamiento horizontal.
- Descarga, consulta, cuota insuficiente inducida y recuperación tras fallo. Actualización desfasada con comprobación de integridad y conservación de la descarga anterior. Los estados se propagan a una segunda pestaña.
- Apertura y actividad de Academy con el contexto del navegador físicamente sin conexión. Atlas ofrece listas y carga el mapa cuando se solicita.
- IndexedDB conserva el borrador después de recargar. La verificación y el servidor se interceptan en la prueba para comprobar envío voluntario, fallo, reintento con la misma clave de idempotencia y acuse. Las solicitudes excluyen fotos y coordenadas.
- Las capturas se generan con `LITE_SCREENSHOTS=/ruta python tests/test_lite.py http://127.0.0.1:8891`.

Para reproducir, ejecuta `npm ci`, instala `tests/requirements.txt` y Chromium de Playwright, compila con `npm run build` y sirve `dist` en el puerto 8891. `.github/workflows/verificar.yml` ejecuta las pruebas de sintaxis, publicación, componentes, navegador y Postgres. Los perfiles de carga y resultados de Lighthouse están en [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## Verificaciones fuera del laboratorio

Queda pendiente probar con dispositivos Android antiguos y lectores de pantalla físicos, medir Core Web Vitals de usuarios y confirmar la retención tras presión de almacenamiento del sistema. Las pruebas simulan la cuota y las respuestas de envío con casos controlados. Los pilotos de Chira Report, cuentas institucionales, sincronización remota y Web Push requieren credenciales, autorización y verificaciones en el entorno de la institución antes de su activación.
