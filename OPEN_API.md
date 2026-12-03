# API de Chira Open

La función de Cloudflare Pages ofrece `GET /api/open/v1/catalog` y `GET /api/open/v1/rows`. La segunda ruta exige `dataset`. Acepta `district`, `from`, `to`, `page`, `limit` y `sort`. La página empieza en 1 y el tamaño máximo es 100. El orden es reciente o antiguo. Los años se aplican al periodo de observación.

Ejemplo de consulta en el mismo alojamiento

```text
GET /api/open/v1/rows?dataset=base-dengue-2026&district=200601&from=2026&limit=5
```

La respuesta incluye versión, fuente, diccionario, condiciones, tamaño, total de filas seleccionadas y filas paginadas. El contrato OpenAPI se descarga en `/open-data/openapi.json`. Las solicitudes inválidas reciben un objeto `error` con código y mensaje. El cliente puede conservar una respuesta durante 120 segundos. El límite de 60 solicitudes por minuto opera por cliente e instancia. La cuota del plan gratuito es compartida por las Functions y Workers de la cuenta. El catálogo estático y los informes locales siguen operativos si falla la API.

Compila con `npm run build`. Para verificar el endpoint usa la vista previa de Pages o un entorno Pages local. Un servidor de archivos como `http.server` solo aloja el catálogo estático.
