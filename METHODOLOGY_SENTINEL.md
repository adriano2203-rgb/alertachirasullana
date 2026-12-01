# Metodología de Chira Sentinel

Sentinel apoya decisiones preventivas cotidianas en los ocho distritos de Sullana. Cada recomendación experimental se obtiene mediante reglas deterministas. Los avisos de las autoridades se consultan en un apartado independiente. Los datos disponibles permiten describir condiciones ambientales y recuentos notificados. Para inferir riesgo individual o proyectar casos harían falta datos y validación adicionales.

## Fuentes y calidad

| Entrada | Procedencia y cobertura | Uso |
| --- | --- | --- |
| Temperatura, humedad y lluvia | Conector de Chira Intelligence y Chira 360 a Open-Meteo. Salidas de modelos para un punto de referencia por distrito. La hora mostrada corresponde a la lectura del modelo en Perú. | La temperatura y la humedad son descriptivas. Los acumulados de lluvia se evalúan por ventanas. La lluvia retrospectiva es una estimación del modelo, mientras que los días futuros se muestran como pronóstico. |
| Persistencia de lluvia | Tres días calendario completos de Perú que terminan ayer. Se cuenta la racha consecutiva que termina ayer con al menos 1 mm estimado por día. | Es una aproximación de persistencia de lluvia. Para caracterizar acumulaciones de agua se requieren observaciones directas. |
| Observaciones ambientales moderadas | Conector distrital de Chira Atlas. La consulta pública, cuando está habilitada, trae hasta 200 observaciones de la provincia. Sentinel conserva distrito y fecha para contar los siete días completos que terminan ayer. | La fecha de actualización es la de la consulta, no la fecha de la última observación. Los grupos inferiores a cinco se ocultan. El recuento describe la muestra y depende de la moderación y la participación. |
| Estadísticas de Chira Report | API pública del piloto con sus controles existentes. Último mes disponible, agrupado por distrito y categoría. | Contexto mensual. Sentinel suma únicamente grupos publicados con cinco o más incidencias. La suma no representa el total distrital. |
| Tendencias epidemiológicas | Chira Intelligence, publicaciones de la Subregión de Salud Luciano Castillo Colonna y archivo del CDC Perú. | Se comparan dos bloques consecutivos de cuatro semanas de dengue cuando la misma serie tiene las ocho semanas completas. Entre distritos se compara solo el mismo año, semana, fuente y fecha de publicación. Los cortes de leptospirosis son acumulados y se muestran como tales. |
| Avisos oficiales | Publicaciones georreferenciadas de SENAMHI reutilizadas desde Chira Atlas. Conector de avisos sanitarios del piloto en Sullana y Bellavista. | Se muestra la fecha del producto y se enlaza al emisor para confirmar vigencia. Los avisos oficiales no forman parte de las reglas experimentales. |

[Open-Meteo y parámetros del pronóstico](https://open-meteo.com/en/docs) · [Licencia y términos de la API](https://open-meteo.com/en/terms) · [Series de Chira Intelligence](INTELIGENCIA.md) · [Fuentes de Chira Atlas](CHIRA_ATLAS.md) · [Chira Report](CHIRA_REPORT.md) · [SENAMHI](https://www.senamhi.gob.pe/?p=avisos-meteorologicos)

### Reglas iniciales

| Recomendación | Se activa si | Fuente de las acciones |
| --- | --- | --- |
| Revisar los recipientes después de la lluvia | Al menos 5 mm en los últimos 3 días completos y al menos 2 días consecutivos con 1 mm o más, hasta ayer. | [MINSA · Prevención de criaderos en casa](https://www.gob.pe/institucion/minsa/noticias/1341720-como-prevenir-en-el-hogar-la-aparicion-del-zancudo-que-transmite-el-dengue) |
| Preparar recorridos ante lluvia prevista | Al menos 10 mm previstos sumando los siguientes 2 días completos. El día en curso se excluye de ambos acumulados. | [MINSA · Temporadas de lluvia y salud](https://www.gob.pe/21265-las-temporadas-de-lluvias-y-la-salud) |
| Revisar el entorno y evitar agua estancada | Al menos 5 observaciones moderadas en la muestra del distrito durante los últimos 7 días completos. | [MINSA · Prevención de leptospirosis ante lluvias](https://www.gob.pe/institucion/minsa/noticias/1358229-minsa-brinda-recomendaciones-para-evitar-contraer-leptospirosis-en-regiones-afectadas-por-lluvias) |

Los **umbrales son criterios editoriales experimentales de Alerta Chira**. Las fuentes MINSA respaldan las medidas preventivas generales. La humedad, la temperatura, los recuentos epidemiológicos y los avisos oficiales se presentan por separado para evitar inferencias causales.

Las reglas de lluvia necesitan todas las fechas y valores de su ventana. Los registros duplicados, las temperaturas mínima y máxima invertidas dentro de la ventana o las marcas temporales incompatibles impiden la activación de la regla afectada. Pasadas seis horas desde la lectura o consulta meteorológica, se etiqueta como antigua. Para observaciones moderadas el corte de consulta dura dos horas. Un cero reportado cuenta como una lectura válida. Una serie semanal con fecha de publicación desconocida o superior a 90 días se etiqueta como histórica.

## Actualización y privacidad

- **Publicación programada.** GitHub Actions evalúa las reglas meteorológicas cada tres horas, al minuto 17. La programación opera en `main`. La misma acción permite una ejecución manual en esa rama. Guarda un corte meteorológico libre de datos personales en `sentinel-data`, con protección contra actualizaciones concurrentes. Ante fallos parciales conserva temporalmente lecturas anteriores con sus marcas originales. Si todas las consultas fallan, queda el corte anterior.
- **Cloudflare Pages.** La función `GET /sentinel-snapshot` obtiene exclusivamente el JSON público de la rama de datos, devuelve solo campos validados y responde con 503 si el corte falta o expiró. La respuesta vigente se puede reutilizar durante cinco minutos. `_routes.json` limita la ejecución de Pages Functions a esta ruta, evitando invocaciones por cada recurso estático.
- **Durante la visita.** El tablero comprueba el corte programado al entrar, al recuperar la conexión y cada veinte minutos con la pestaña visible. Si faltan lecturas utilizables, puede consultar Open-Meteo directamente con permiso. Se envía el punto de referencia del distrito. La consulta de datos comunitarios se activa por separado y respeta los interruptores del piloto. Los datos meteorológicos se vuelven a evaluar al cambiar de distrito.
- **Historial.** Hasta 30 días y 140 episodios por historial. Se agrupan las activaciones del mismo distrito, regla y revisión mientras no haya una evaluación negativa y el intervalo entre evaluaciones activas sea de hasta 36 horas. Una lectura insuficiente mantiene el episodio previo en el historial sin mostrarlo como recomendación activa. La copia local se puede borrar. El corte programado no incluye observaciones ciudadanas ni genera avisos sanitarios oficiales.
- **Sin conexión.** El tablero, las reglas publicadas y las series incluidas se pueden consultar tras instalarse la caché. Tras recargar sin conexión se conserva el historial local. Las consultas dinámicas pendientes muestran disponibilidad limitada.

El conector de Open-Meteo comparte condiciones de uso con Chira Intelligence. Para operación comercial se debe revisar el plan de API y la atribución antes de activar publicidad o servicios de pago. [Condiciones de Open-Meteo](https://open-meteo.com/en/terms)

## Mantenimiento

1. Abre `/sentinel-admin`, selecciona las reglas activas y ajusta los umbrales permitidos. Descarga el borrador con una revisión nueva.
2. Un colaborador crea un Pull Request que sustituye `sentinel-reglas.json`. Las medidas y fuentes se revisan junto con las definiciones de `sentinel-modelo.mjs`. El build y las pruebas validan el formato y las condiciones.
3. Tras la aprobación y despliegue en `main`, comprueba `GET /sentinel-snapshot` después de ejecutar el workflow, y verifica que el corte trae la hora y los distritos esperados. Antes de esa primera ejecución es normal que la función devuelva 503. La acción necesita permiso para crear o avanzar `sentinel-data` con su token efímero. Los commits llevan `[CF-Pages-Skip]`.
4. Para verificar el productor fuera de GitHub ejecuta `node scripts/actualizar-sentinel.mjs anterior.json siguiente.json`. La entrada puede ser una ruta inexistente para el primer corte. La orden usa los servicios reales y solo escribe el archivo de salida local.

[GitHub Actions · Programación](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Cloudflare Pages · Rutas de Functions](https://developers.cloudflare.com/pages/functions/routing/)

## Evolución científica

El módulo de fuentes entrega observaciones fechadas con estados de calidad. La función pura de evaluación consume ese contexto y devuelve estados y comprobaciones auditables. Un análisis estadístico futuro puede usar la misma interfaz de observaciones en un entorno separado. Antes de incorporar cualquier modelo al tablero se necesitan controles de cobertura y sesgo, protocolo de validación independiente y evaluación prospectiva por distrito. El tablero actual publica reglas preventivas y estadísticas descriptivas.

## Verificación

`node tests/test_sentinel.mjs` cubre escenarios normales, extremos, incompletos y contradictorios, privacidad de recuentos pequeños, deduplicación, comparación de semanas, exportación de campos permitidos y fallos parciales o completos del productor. `python tests/test_sentinel.py <URL-del-build>` cubre navegación, consentimiento, cambios de distrito, accesibilidad automatizada, validación del editor y consulta sin conexión. El primer cron de producción queda pendiente hasta que la función llegue a `main`. Las verificaciones del piloto comunitario continúan en [CHIRA_REPORT.md](CHIRA_REPORT.md).
