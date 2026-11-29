# Guía del barrio · Alerta Chira 4.4

En Inicio y en el menú aparece **Guía del barrio**. Abre también como `/barrio.html`; para enlazar un distrito usa `?distrito=200601` y para enlazar una ficha añade, por ejemplo, `#ficha-aniego`. La versión incluye los ocho códigos distritales de Sullana. El filtro limita agenda, servicios e historial y mantiene visibles los canales de alcance provincial.

## Mantener la información

Edita `barrio-datos.js` y vuelve a publicar el sitio. Cada registro debe conservar un enlace a la publicación de su entidad responsable. La guía parte de un catálogo editorial local y no se sincroniza automáticamente con las entidades.

| Colección | Qué documentar |
|---|---|
| `events` | Fecha `AAAA-MM-DD` de Perú, distrito, nombre, organizador, lugar, estado `programada`, `reprogramada` o `cancelada` y fuente. Para una fecha movida, usa la nueva fecha y explica el cambio en `note`. Si la institución solo anunció una intención, espera la convocatoria con fecha. Las fechas pasadas salen de la agenda. |
| `services` | Distrito, categoría, contacto o dirección y fuente. Para un punto temporal, añade `starts` y `until` con las fechas publicadas. El listado oculta los puntos fuera de esas fechas. Para poner un marcador, añade coordenadas contrastadas y el enlace cartográfico `coordinatesSource`. |
| `history` | Año o fecha confirmada, distrito si se conoce, nombre, organizador, resultado publicado y fuente. Un anuncio de campaña no confirma que se haya realizado. |
| `guides` | Texto breve y fuente oficial. Las fichas impresas y el texto para WhatsApp se generan con el mismo texto. Si se cambia el contenido, actualiza también el audio. |

La fecha `reviewedOn` corresponde a la última revisión de las fuentes del catálogo. Ajusta la versión del service worker y las URLs versionadas de la guía si vas a publicar un cambio de datos. Los audios son narraciones sintéticas en español, generadas localmente con [Piper, voz Ald (es-MX)](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/ald/medium/MODEL_CARD). El texto de cada narración está disponible en la guía enlazada.

## Consultar sin conexión

Tras una primera carga con el service worker instalado, se pueden consultar las guías, los listados guardados, las fuentes como referencia y los audios. Las teselas de OpenStreetMap y las páginas externas requieren conexión. Para agua temporal y albergues, confirma el aviso vigente con el organizador.

## Verificar antes de publicar

Ejecuta `npm run test:syntax` y sirve la raíz con `python -m http.server 8769`. Desde otra terminal ejecuta `python tests/test_barrio.py`. Las tres jornadas de prueba y los puntos de agua ficticios se inyectan únicamente durante la prueba.
