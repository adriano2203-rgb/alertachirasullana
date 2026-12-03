# Validación de Chira Open 4.30.0

`node tests/test_open.mjs` verifica las matemáticas, los valores cero, ausentes y suprimidos, el denominador, las filas permitidas, exportación, recuperación documental, parámetros, permisos y límite por instancia de la API.

`python tests/test_open.py` usa Chromium y axe. Recorre las cinco vistas con resoluciones de 320, 390, 768, 1366 y 1920 px, filtra, comprueba paginación y abre un conjunto guardado sin conexión. Verifica CSV, JSON, la estructura ZIP/OOXML de XLSX el PDF generado en Chromium y el GeoJSON de RENIPRESS. Con `OPEN_SCREENSHOTS` guarda capturas. GitHub Actions publica el archivo de capturas de esa ejecución. Usa una URL de Pages para validar el endpoint desde la interfaz.

La compatibilidad se comprueba en Chromium emulado. La prueba offline también abre el corte fechado de Sentinel. Las validaciones de lectores de pantalla y equipos físicos quedan pendientes. Los datos del modelo requieren una respuesta vigente de Sentinel. Los socios institucionales y el acceso comunitario requieren validación en su entorno antes de activarse.

La portada de Explorar solicitó aproximadamente 266 kB decodificados en una navegación local. El presupuesto automatizado es 330.000 bytes. Los módulos de gráficos, exportación y recuperación se importan al utilizar su vista.
