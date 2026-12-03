# Catálogo de datos

El inventario compilado se consulta en `/open-data/catalog.json`. Los datos de cada conjunto se descargan a petición. La clave y su huella de versión permiten citar una edición específica. Se mantienen ocho códigos UBIGEO. Las filas sin un distrito único usan `null`.

| Conjuntos | Alcance y estado |
| --- | --- |
| Dengue 2023, 2024 y 2025 | Agregados distritales semanales derivados del archivo CDC existente. Semanas sin fila y grupos pequeños conservan su propio estado |
| Dengue 2026 | Boletín de la Subregión Luciano Castillo Colonna hasta SE 44 |
| Leptospirosis 2026 | Valores acumulados de los cortes oficiales. Cada fila conserva la fuente que le corresponde |
| Lluvia observada | Dos observaciones históricas de Lancones y Mallares publicadas por SENAMHI |
| Temperatura de estación | Ficha de fuente disponible, sin filas editoriales en esta edición |
| Estimaciones ambientales | Reutiliza el corte programado de Sentinel para temperatura, humedad, precipitación y persistencia. Reutiliza el corte vigente si responde el servicio y permite abrir una copia de archivo fechada |
| Población e inundaciones | Censo 2017 y escenarios del plan provincial 2025–2030 |
| RENIPRESS | Selección de diez establecimientos públicos. GeoJSON de esas sedes |
| Infraestructura e hidrografía | Sedes municipales documentadas y extracto independiente de OSM con GeoJSON |
| SENAMHI | Archivo publicado de avisos, con indicación de que el producto es un corte fechado |
| Campañas y Academy | Tres referencias a campañas o jornadas oficiales y siete cursos públicos |
| Connect y Report | Tres documentos institucionales de referencia. La serie distrital mensual de Report requiere autorización editorial |

La API publica los 13 conjuntos marcados como publicados. El catálogo web también presenta dos grupos de referencias, un corte programado y dos entradas pendientes. Las fechas sin valor documentado se muestran sin dato.
