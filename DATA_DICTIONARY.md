# Diccionario de datos

| Campo | Descripción |
| --- | --- |
| `id`, `version` | Identificador persistente del conjunto y huella SHA-256 truncada de contenido y metadatos |
| `source.name`, `source.url`, `source.published` | Autor o institución, enlace y fecha de publicación declarada. La fila puede sustituir estos valores con el boletín específico |
| `consulted`, `reviewed` | Fecha de consulta documentada y fecha de revisión editorial. Una consulta desconocida se conserva nula |
| `district` | UBIGEO distrital, del 200601 al 200608. Nulo para alcance más amplio |
| `period` | Día ISO, año o semana epidemiológica `AAAA-SEnn`. La ficha indica la granularidad |
| `label`, `values` | Identidad visible de la observación y valores según las variables del conjunto |
| `status` | `publicado`, `ausente`, `suprimido`, o `estimado` en el flujo de Sentinel |
| `quality` | Registros, áreas, años, ausencias, supresiones y atípicos por variable |

Recuentos de vigilancia en casos, población en personas, exposición en personas o viviendas, temperatura en °C, humedad en % y precipitación en mm. IPRESS es un texto para conservar ceros a la izquierda. La comparabilidad de casos semanales y acumulados depende del método original. El mapa usa códigos distritales y conserva los huecos de cobertura.
