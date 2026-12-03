# Fuentes y revisión editorial

| Fuente | Uso o verificación |
| --- | --- |
| CDC Perú / MINSA / Plataforma Nacional de Datos Abiertos | Series y boletines existentes de vigilancia. El observatorio permite descargar archivos y no se añade una API sin contrato verificado. [Archivo CDC](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue) · [Observatorio de clima y salud](https://app7.dge.gob.pe/maps/clima-salud/) |
| Gobierno Regional de Piura / Subregión Luciano Castillo Colonna | Recuentos distritales de dengue y cortes acumulados de leptospirosis. [Publicaciones de la Subregión](https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc) |
| SENAMHI | Boletín de extremos y archivo meteorológico. Se conserva el origen de cada dato. [Boletín](https://www.senamhi.gob.pe/load/file/02245SENA-4.pdf) · [IDESEP](https://idesep.senamhi.gob.pe/portalidesep/wms.do) |
| INEI / MEF | Censo 2017 transcrito del plan provincial y límites referenciales existentes. [INEI](https://www.inei.gob.pe/) · [Capa distrital](https://ws.mineco.gob.pe/server/rest/services/cartografia_base_limites/MapServer/3) |
| Municipalidad Provincial de Sullana / CENEPRED / SIGRID | Exposición, planes y referencias municipales. [Plan provincial](https://sigrid.cenepred.gob.pe/sigridv3/documento/21359) · [Portal municipal](https://www.gob.pe/munisullana) |
| ANA | Metadatos hidrológicos accesibles en el catálogo de SERFOR. La capa abierta redistribuida proviene del extracto ODbL utilizado por Atlas. [Metadatos ANA](https://geo.serfor.gob.pe/geoservicios/rest/services/Integracion/Int_IDE_ANA/MapServer) |
| SUSALUD | Selección de RENIPRESS validada previamente en Atlas. [Ficha y descarga](https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress/resource/9df4b2de) |
| OMS y OPS | Referencias metodológicas de alcance internacional. Consultadas para contexto y excluidas del cálculo distrital. [OMS](https://www.who.int/health-topics/dengue-and-severe-dengue) · [OPS](https://www.paho.org/es/temas/dengue) |
| Open-Meteo | Chira Open consume la publicación de Sentinel. Revisa la fecha de consulta y la salida del modelo. Si falla el servicio, abre el corte de archivo identificado por el commit de origen. [Documentación](https://open-meteo.com/en/docs) |

## Incorporar una edición

Identifica titular, condiciones de reutilización, enlace, método, cobertura, variables y fechas. Guarda la referencia y un hash verificable en el PR de importación. Para boletines, transcribe solo agregados de distrito por periodo, contrasta con la tabla original e incorpora el archivo con `scripts/importar-inteligencia.mjs`. Los avisos, actividades y servicios siguen los archivos de los módulos existentes. Compila, revisa los cambios de versiones, inspecciona ausencias y supresiones y solicita revisión editorial antes de integrar. El catálogo deja en blanco las fechas que no consten en el original.
