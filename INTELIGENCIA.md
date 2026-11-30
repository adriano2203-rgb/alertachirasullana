# Chira Intelligence

El módulo vive en `inteligencia.html` y se abre desde **Inteligencia territorial**. El selector acepta los ocho UBIGEO de Sullana y recuerda el distrito de la aplicación cuando existe una preferencia previa. También puede recibirse por URL, por ejemplo `inteligencia.html?distrito=200605`.

## Fuentes y cobertura

| Fuente | Evidencia y disponibilidad | Integración |
| --- | --- | --- |
| CDC Perú y Ministerio de Salud | La sala oficial publica dengue y leptospirosis. El CDC identifica el evento y la institución, mientras que cada publicación establece su alcance y fecha. [Salas de vigilancia del CDC](https://www.dge.gob.pe/portalnuevo/vigilancia-epidemiologica/salas-de-situacion-de-salud-vigilancia-epidemiologica/) · [Sala de zoonosis](https://app7.dge.gob.pe/maps/sala_zoonosis/) | Series históricas de dengue del archivo del CDC. Para las actualizaciones distritales se utiliza el corte documentado de la Subregión. |
| Plataforma Nacional de Datos Abiertos | El catálogo documenta un CSV nacional de dengue hasta 2025 con UBIGEO y semana. El acceso directo a las fichas de dengue y zoonosis respondió 403 durante esta verificación. El archivo de zoonosis conservado en el entorno carecía de registros A27 para los ocho UBIGEO. [Dengue](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue) · [Zoonosis](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-las-zoonosis) | Reutiliza los recuentos de 2023–2025 ya agregados por el proyecto. La vía de actualización parte de un archivo oficial descargado por el operador. |
| Subregión Luciano Castillo Colonna | Los recuentos de dengue incorporados llegan a la SE 44 de 2026, con fecha 11 de noviembre. Los acumulados de leptospirosis incorporados corresponden a las SE 26, 27, 28, 29 y 32 de 2026. [Boletín SE 44, p. 7](https://cdn.www.gob.pe/uploads/document/file/10951154/8818453-sala-situacional-semanal-de-dengue-integral-srslcc-se-44-2026.pdf) · [Sala situacional](https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc) | Se reutilizan los datos existentes y sus enlaces originales por serie o corte. Para nuevos PDF, se transcriben y contrastan los totales antes de importar. |
| SENAMHI | El portal ofrece descargas por estación, entre ellas Lancones y Mallares. La tabla 2 del monitoreo incluye dos mediciones históricas extremas de esas estaciones. [Descargas de Piura](https://www.senamhi.gob.pe/servicios/main.php?dp=piura&p=descarga-datos-meteorologicos) · [Monitoreo N.º 14, tabla 2](https://www.senamhi.gob.pe/load/file/02245SENA-4.pdf) | Se muestran como observaciones puntuales, identificadas con estación y fecha de observación. La importación admite medias diarias de temperatura y precipitación. La cobertura de series regulares por distrito sigue pendiente. |
| CENEPRED y SIGRID | El catálogo ofrece documentos, mapas y descarga de capas. El servicio ArcGIS inspeccionado declara Query pero no lista capas ni tablas propias. [SIGRID](https://sigrid.cenepred.gob.pe/sigridv3/) · [Metadatos ArcGIS](https://sigrid.cenepred.gob.pe/arcgis/rest/services/Geoprocesamiento/Geoprocesamiento/MapServer?f=pjson) | Se incorporan documentos georreferenciados y el cuadro 62 de exposición a inundaciones del plan municipal publicado en 2025, página impresa 125. Incluye personas y viviendas por distrito y nivel de susceptibilidad. [Plan municipal de Sullana](https://sigrid.cenepred.gob.pe/sigridv3/documento/21359) |
| Open-Meteo | La API de pronóstico ofrece datos de modelos para un punto y una zona horaria. Su acceso gratuito está indicado para uso no comercial. [Contrato de pronóstico](https://open-meteo.com/en/docs) · [Condiciones de acceso](https://open-meteo.com/en/pricing) | Carga automática al autorizar clima externo, al vencer el intervalo con la página visible y al recuperar conexión. La consulta usa el punto de referencia del distrito y la zona `America/Lima`. |

En dengue se comparan los recuentos de las semanas con dato y se muestra la cobertura. Los ceros publicados se conservan. En leptospirosis se usa el mismo último corte disponible dentro del filtro para comparar los distritos. Los acumulados de diferentes cortes pueden cambiar por revisión. Las series de la Subregión y del CDC se ofrecen por separado porque sus definiciones y calendarios de publicación pueden diferir.

La susceptibilidad por inundación se presenta como escenario territorial del plan municipal. Las estaciones se identifican como observaciones puntuales y Open-Meteo como estimaciones de modelos. La probabilidad de precipitación se refiere a lluvia. El tablero carece de un modelo clínico y mantiene los reportes comunitarios en el mapa de observaciones.

## Arquitectura

- `inteligencia-modelo.mjs` define los distritos, el contrato editorial y las reglas de agregación y CSV.
- `inteligencia-fuentes.mjs` separa el adaptador del catálogo local y el de Open-Meteo. El primero devuelve un catálogo validado y el segundo normaliza el pronóstico a hora del modelo, indicadores actuales y días. Para incorporar un proveedor, implementa y prueba el adaptador antes de entregar ese mismo contrato al módulo.
- `inteligencia.mjs` aplica filtros y presenta los resultados. El selector de semana o día permite explorar el gráfico con teclado. Las estadísticas semanales también tienen una tabla.
- `inteligencia-publica.json` almacena publicaciones, escenarios y observaciones verificadas. El build lo valida, lo sirve desde el mismo origen y lo incluye en la caché del service worker. Las notas y nombres se presentan como texto. Solo se admiten enlaces HTTPS a entidades oficiales en las importaciones.

La caché meteorológica guarda únicamente pronósticos de hasta ocho puntos distritales, sin geolocalización del dispositivo. Reutiliza una consulta fresca hasta 20 minutos. Ante fallo u operación sin conexión puede mostrar un pronóstico guardado de hasta seis horas con su hora de consulta. Retirar el permiso de clima borra la caché meteorológica del navegador. Las exportaciones contienen cifras públicas agregadas, criterio temporal y fuente. El CSV epidemiológico incluye el período de los ocho distritos, conserva cero y ausencia como valores distintos y no incluye filas de pacientes.

## Incorporar una publicación oficial

1. Descarga la fuente desde el enlace oficial. Registra la entidad, el URL de la publicación, la fecha que declara y las páginas o tablas consultadas. Verifica la provincia mediante UBIGEO, en especial para distritos homónimos.
2. Copia el catálogo público y añade la nueva publicación en la colección correspondiente. Para una edición que sustituya una serie editorial, conserva su identificador y actualiza toda la serie en el catálogo. Contrasta la transcripción con los totales del documento antes de publicarla.
3. Valida el archivo con `npm run inteligencia:importar -- ruta/al/catalogo.json --check`. Una vez revisado, ejecuta el mismo comando sin `--check` para instalar el catálogo validado en el repositorio. Compila con `npm run build` y revisa el resultado. El catálogo es una publicación completa. Conserva en el archivo las entradas de las fuentes que siguen vigentes.
4. Para el archivo histórico de dengue de 2023 a 2025, descarga el CSV nacional de la ficha del CDC y ejecuta `python scripts/agrupar-semanas.py /ruta/archivo.csv`. La herramienta genera `salud-semanas.js` con recuentos. Revisa la diferencia antes de publicar. Los datos de otros años se pueden agrupar externamente al mismo nivel y añadir como serie editorial con su definición. Mantén el CSV original fuera del artefacto web.

| Elemento | Campos |
| --- | --- |
| Catálogo | `version: 1`, `epidemiology`, `stations`, `documents` y, si existe, `flood` |
| Fuente | `name`, `url`, `published` en formato AAAA-MM-DD o `null` si la fuente carece de fecha verificada |
| Serie epidemiológica | `id` único en minúsculas y distinto del prefijo `base-`, `disease` dengue o leptospirosis, `year`, `mode` weekly o cumulative, `definition`, `source`, `rows` |
| Fila de serie | `district` como código de seis caracteres, `week` de 1 a 53, `count` entero o `null`, y `source` opcional para el boletín de una fila |
| Estación | `district`, `station`, `day`, `metric` precipitation en mm o meanTemperature en °C, `value`, `source`, `note` opcional |
| Documento | `district` o `null` para el ámbito provincial, `title`, `year`, `source` |
| Inundación | `year`, `reference`, `source`, `rows` con `district`, `level` veryHigh, high, medium o low, `people` y `homes` |

Las cuentas y los roles del portal se gestionan por separado. Para esta publicación basta con el proceso de compilación GitHub y Cloudflare Pages. El pronóstico consulta el acceso no comercial en el navegador. Si la plataforma pasa a uso comercial, la configuración requiere revisar la licencia del proveedor y guardar la clave comercial en un servicio del lado servidor.

## Verificación

```sh
npm ci
npm run test:syntax
npm run build
node tests/test_inteligencia.mjs
python -m http.server 8842 --bind 127.0.0.1 -d dist
```

En otra terminal ejecuta `python tests/test_inteligencia.py http://127.0.0.1:8842`. La suite usa respuestas meteorológicas controladas para reproducir carga, fallo y modo sin conexión. El catálogo publicado utiliza las fuentes oficiales indicadas.

## Perfiles distritales de Chira 360

Los perfiles se enlazan con `/chira-360?distrito=200601` en Cloudflare Pages. El código corresponde al UBIGEO. La selección manual o por ubicación guarda el nombre del distrito en la preferencia común de Alerta Chira. Las coordenadas se comparan en el dispositivo con la cartografía de referencia. Si el círculo de precisión alcanza un límite o cae fuera de los ocho distritos, se pide una selección manual.

El archivo `assets/territorio/sullana.json` contiene los polígonos WGS84 y las capitales distritales del servicio del MEF, consultado el 30 de noviembre de 2026. La consulta filtra `NOMBDEP='PIURA' AND NOMBPROV='SULLANA'` y solicita los campos `UBIGEO,CAPITAL,FUENTE`, geometría con `outSR=4326`, precisión de cinco decimales y simplificación de `0.00012` grados. La capa carece de fecha de vigencia declarada. La población se tomó de la columna del Censo 2017 del cuadro 2, página impresa 17 del plan provincial 2025–2030. El build valida los ocho códigos y los polígonos. [Capa distrital del MEF](https://ws.mineco.gob.pe/server/rest/services/cartografia_base_limites/MapServer/3) · [Plan provincial en SIGRID](https://sigrid.cenepred.gob.pe/sigridv3/documento/21359)

Los cortes de vigilancia y los registros de estación se actualizan en las fuentes de Chira Intelligence. El directorio y las campañas se mantienen en `salud-datos.js` y `barrio-datos.js`. El piloto de avisos en línea cubre Sullana y Bellavista. Las observaciones se leen mediante el conector existente si se habilita la comunidad y solo se presentan la categoría y la fecha. El archivo de publicaciones y campañas permanece identificado como histórico.

Ejecuta `node tests/test_chira360.mjs` para verificar la geometría, el selector y los cortes. Con el artefacto compilado servido localmente, ejecuta `python tests/test_chira360.py http://127.0.0.1:8862` para probar las ocho fichas y las respuestas controladas de los servicios en Chromium.
