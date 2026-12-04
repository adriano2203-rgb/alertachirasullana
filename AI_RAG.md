# Recuperación documental

El índice invertido y el catálogo se compilan con Chira Open. Chira AI reutiliza `retrievePublic`, separa términos de apoyo y vuelve a ordenar por coincidencias en títulos, fragmentos, autoridad editorial y etiqueta histórica. El ranking premia términos completos y tolera variantes de una edición para términos suficientemente largos. Recupera hasta cuatro documentos y dos fragmentos por documento, con cuerpo y contexto acotados.

Las fichas conservan identificador, edición, fecha, fuente, institución y cobertura distrital cuando constan. La fecha ausente se conserva ausente. Las entradas históricas pueden consultarse con su etiqueta. Un comunicado con vigencia en el archivo se consulta mediante el conjunto de avisos, no por el resultado textual. Los fragmentos de Academy son resúmenes educativos, aunque remitan a una publicación oficial.

El catálogo previo contiene MINSA, CDC Perú, fuentes de la Subregión de Salud de Piura, SIGRID/CENEPRED, Municipalidad de Sullana y Academy. Se añadieron resúmenes editoriales de OMS, OPS, ANA, INEI y SENAMHI con sus fuentes originales. El directorio usa RENIPRESS. El modelo meteorológico usa Open-Meteo y las fichas de estación usan publicaciones de SENAMHI. Los avisos publicados se leen del catálogo público de Chira Alerts. Las nuevas referencias pueden verse en Transparencia de Chira Open.

La recuperación documental no depende de embeddings. Antes de incorporar búsqueda semántica se necesita un conjunto de relevancia juzgado y comparar variación de cobertura, precisión y costo.

[OMS](https://www.who.int/es/news-room/fact-sheets/detail/dengue-and-severe-dengue) · [OPS](https://www.paho.org/es/temas/dengue) · [ANA](https://www.gob.pe/institucion/ana/noticias/951987-piura-por-primera-vez-la-ana-conforma-el-grupo-territorial-de-la-cuenca-chira) · [INEI](https://www.inei.gob.pe/estadisticas/censos/) · [SENAMHI](https://www.senamhi.gob.pe/?p=avisos-meteorologicos).
