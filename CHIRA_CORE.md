# Chira Core 4.31.0

La rama de consolidación parte de main b1165df, versión 4.30.0, después de la fusión de Chira Open. La publicación utiliza GitHub, Cloudflare Pages Functions, npm run build y dist. Los cambios de producto se revisan en el [PR 12](https://github.com/adriano2203-rgb/alertachirasullana/pull/12).

## Diagnóstico y verificación

El archivo de sentinel-data pasó la validación en Node y ocupaba 10 263 bytes frente a un máximo de 200 000. El trabajo 47020579443 registró ocho distritos. En producción la función respondía 503. Un primer despliegue instrumentado identificó la fase de la petición anterior a la lectura del cuerpo. Un segundo despliegue cambió exclusivamente el modo de redirección y su aserción de prueba. Cloudflare devolvió 200 con los ocho distritos y la misma marca temporal que GitHub. La generación programada, el TTL del proveedor, el límite de tamaño y el esquema se mantuvieron durante esa comparación. [Diagnóstico](https://c419f558.alertachirasullana.pages.dev/sentinel-snapshot) · [Corrección aislada](https://fd6faf45.alertachirasullana.pages.dev/sentinel-snapshot) · [Registro del generador](https://github.com/adriano2203-rgb/alertachirasullana/actions/runs/47020579443).

Workers recibe la petición con redirect manual, trata 3xx como indisponibilidad, limita la lectura del flujo, comprueba el esquema y conserva fechas de adquisición. El navegador puede consultar el archivo público de Open durante una interrupción. Un corte histórico sirve para estudiar el pasado. Las recomendaciones actuales requieren variables vigentes.

## Orientación para la revisión

| Pregunta | Documento |
|---|---|
| ¿Qué motivó los cambios y qué queda pendiente? | [Auditoría de producto](PRODUCT_AUDIT.md) |
| ¿Qué representa cada cifra meteorológica? | [Tiempo y fuentes](WEATHER_SOURCES.md) · [Radar](RADAR_INTEGRATION.md) |
| ¿Cómo se usan y autorizan los mapas? | [Cartografía](MAP_ARCHITECTURE.md) |
| ¿Cómo cambió la interfaz? | [Diseño](UI_RESTRUCTURE.md) · [Comparativa de escritorio](docs/core/comparacion.jpg) |
| ¿Cómo se comprueba la disponibilidad? | [Servicios](SERVICE_STATUS.md) |
| ¿Cómo se verificó? | [Pruebas](CORE_TEST_RESULTS.md) · [Rendimiento](PERFORMANCE_REPORT.md) |
| ¿Qué puede consultar una futura IA? | [Preparación documental](AI_READINESS.md) |

## EPT y Crea y Emprende 2027

El primer acceso a Salud ofrece atención por distrito y orientación urgente. Territorio conserva el distrito al abrir el perfil. Las prácticas educativas y los borradores tienen alternativas con conectividad limitada. El archivo con fuente y fecha permite explicar en una demostración qué información se pudo comprobar. La reducción del peso inicial se midió en laboratorio. El ahorro de tiempo para una familia, el aprendizaje y la adopción por colegios siguen siendo hipótesis que requieren ensayos de tareas con participantes y consentimiento.

La implementación reutiliza los recursos contratados por el proyecto y conserva las funciones sanitarias gratuitas. El consumo depende del tráfico, de los límites de Pages, Supabase y de los términos del proveedor meteorológico. El paso a una explotación comercial requiere revisar esos términos. La rama no contiene cobros, pagos ni un chatbot.

## Corrección cartográfica posterior

4.31.1 corrige la política de referencia de Atlas y verifica que la base vectorial esté realmente renderizada. La infraestructura local de Chira Core se conserva. [Diagnóstico y arquitectura](MAP_ARCHITECTURE.md).
