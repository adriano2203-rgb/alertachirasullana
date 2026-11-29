# Atención y seguimiento de salud

## Mi plan de salud

El [plan semanal](mi-plan.html) funciona sin cuenta. Marca las tareas de la semana, borra el avance del navegador o descarga el archivo de calendario. El archivo propone revisar las tareas los sábados a las 9 a. m., hora del Perú.

La integración de cuentas usa el correo como usuario y requiere confirmación y recuperación por correo. Antes de habilitarla, completa los datos del responsable en Privacidad, configura el [envío de correo de Supabase](https://supabase.com/docs/guides/auth/auth-smtp) y registra `https://alertachirasullana.netlify.app/mi-plan.html` en [las URL permitidas de Supabase Auth](https://supabase.com/dashboard/project/olhujehseblbxfkpuyze/auth/url-configuration). Verifica que un correo externo pueda confirmar y recuperar su cuenta. El mismo Turnstile del sitio protege los formularios. Una vez verificado el envío y la configuración, pon `personalAccountEnabled: true` en `cloud-config.js`.

La migración `supabase/07-mi-plan.sql` limita cada cuenta a sus propias tareas. Las marcas del navegador se mantienen aparte y el usuario decide si las añade a la cuenta. El historial de síntomas y las notas de seguimiento quedan en el dispositivo.

## Avisos vigentes por distrito

Entra al [portal](colegios.html#avisos-admin) con tu cuenta administradora. En **Avisos de salud**, elige Sullana o Bellavista e incluye la entidad, el enlace oficial, la fecha de la fuente, un resumen y una acción concreta. Escribe también un resumen en lenguaje claro para Salud fácil.

1. Pulsa **Guardar borrador** y revisa ambas versiones. Puedes volver a abrirlo desde la lista.
2. Pulsa **Publicar aviso** para que aparezca en **Salud hoy en mi distrito** y **Salud fácil**. La fecha «Visible hasta» define hasta qué día se muestra en Alerta Chira, según la hora del Perú.
3. Pulsa **Retirar del listado** para ocultarlo antes de esa fecha. Si necesitas corregir un aviso publicado, retíralo, devuélvelo a borrador y publícalo después de revisarlo.

Los avisos vigentes se consultan con conexión y sin iniciar sesión. El texto de los avisos del piloto está en español. El panel publica directamente en la web. Los canales RSS se siguen actualizando desde los archivos del sitio.

## Salud fácil

`salud-facil.html` reúne acciones de emergencia, orientación por teléfono o WhatsApp del MINSA, un directorio básico de Sullana por distrito y guías breves de dengue y leptospirosis. Se puede abrir desde el inicio y desde la página completa de salud.

**Necesito atención ahora** abre la sección `#atencion-ahora` en el idioma elegido y con el distrito de la página de origen. La línea 106 y el mensaje para pedir ayuda se presentan antes de elegir distrito. Las fichas rápidas de Sullana y Bellavista muestran el servicio documentado, el teléfono público, la dirección y el horario del registro. La fecha de revisión documental se distingue de la fecha del registro. La disponibilidad y los apoyos de accesibilidad se confirman con cada establecimiento. Para los demás distritos, el enlace lleva al directorio filtrado de Salud fácil. [RENIPRESS de octubre de 2026](https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress/resource/9df4b2de) · [Números de emergencia del Perú](https://www.gob.pe/547)

Para actualizar las fichas, revisa las entradas `quickCare` y `quickCareReviewedOn` en `salud-datos.js`. El directorio comparte los teléfonos, horarios y direcciones. El servicio de cada ficha tiene su propia fuente.

La guía está disponible en español, inglés y portugués de Brasil, con un selector visible encima de los contactos de emergencia. El cambio de idioma conserva el distrito. El idioma de la última visita queda guardado en el navegador para los accesos a la guía desde el inicio y desde la vista completa.

Los apoyos se pueden combinar. La guía incluye transcripciones, un resumen en pasos cortos, controles táctiles ampliados, un mensaje en español para mostrar en una emergencia y un video de DIRESA Piura sobre dengue con interpretación en Lengua de Señas Peruana. El apartado de lenguas originarias enlaza a un video sobre dengue en quechua y a la colección de recursos del MINSA. Estos recursos externos necesitan conexión. [Boletín DIGESA, p. 20](https://www.digesa.minsa.gob.pe/Boletines/BOLETIN%20DE%20SALUD%20AMBIENTAL%20-%20LIMA%20METROPOLITANA%20Y%20REGIONES%20VOL%2040-%202024.pdf#page=20) · [Recursos del MINSA](https://www.gob.pe/saludenpueblosindigenas)

Los ajustes de tamaño de texto y contraste se comparten entre ambas vistas de salud. La preferencia de movimiento reducido se aplica también al inicio. Los controles táctiles ampliados se aplican en la guía. Las opciones se guardan en el navegador.

Los nueve MP3 en `assets/salud-facil/` corresponden a las señales de alarma, el dengue y la leptospirosis en los tres idiomas. Contienen narración sintética generada con Piper a partir de los guiones marcados con `data-audio-text` en el HTML. Tras una primera visita con conexión y la instalación de la caché, la guía, el directorio y los audios también se pueden consultar sin internet. Los mapas y el chat necesitan conexión. [Voz Ald en español](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/ald/medium/MODEL_CARD) · [Voz LJSpeech en inglés](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/medium/MODEL_CARD) · [Voz Faber en portugués](https://huggingface.co/rhasspy/piper-voices/blob/main/pt/pt_BR/faber/medium/MODEL_CARD)

Para editar las versiones locales, actualiza `scripts/salud-facil.template` o `scripts/salud-facil-textos.json` y ejecuta `python scripts/generar-salud-facil.py`. Si cambias algún guion, actualiza su audio. Las tres páginas del ZIP ya están generadas.

## Vista completa

**Salud hoy en mi distrito** muestra la última publicación incorporada para el distrito elegido. La ficha distingue los boletines de los pronunciamientos, las alertas y las campañas archivadas. **Buscar atención** muestra horarios y teléfonos del registro RENIPRESS de octubre de 2026. El filtro de 24 horas se basa en el horario publicado. Los servicios se documentan con una fuente propia cuando corresponde. Para las rutas se usa el nombre y la dirección registrados.

**Seguir avisos** guarda la preferencia de distrito en el navegador. El canal RSS se puede añadir a un lector para recibir los avisos que se publiquen en Alerta Chira. Al actualizar `notices` en `salud-datos.js`, verifica fecha, ámbito y fuente, y ejecuta `npm run salud:avisos`. Publica también la carpeta `avisos/`. Los canales se generan como archivos estáticos. La revisión e incorporación de avisos se realiza al actualizar el sitio.

**Evolución por semanas** utiliza estas fuentes.

- Dengue de 2026. Casos por semana y distrito hasta la SE 44. La transcripción de la página 7 del boletín de la Subregión coincide con el total impreso para cada distrito. [Boletín de dengue de la SE 44](https://www.gob.pe/institucion/regionpiura-dsrslcc/informes-publicaciones/8818453-sala-situacional-semanal-de-dengue-integral-semana-44-dia-11-de-noviembre-del-2026-oficina-de-epidemiologia)
- Dengue de 2023 a 2025. Recuento de filas por UBIGEO y semana de inicio de síntomas en el archivo público del CDC Perú. Un guion indica una semana sin filas para esa selección. Para regenerarlo, descarga el CSV original y ejecuta `python scripts/agrupar-semanas.py DENGUE.csv`. [Datos Abiertos del CDC Perú](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue)
- Leptospirosis de 2026. Acumulados de probables y confirmados en los cortes 26, 27, 28, 29 y 32 de la Subregión. Cada fila enlaza a su PDF. Los cortes faltantes aparecen con un guion. [Salas situacionales de la Subregión](https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc)
- Corte de DIRESA Piura. Tabla histórica de la SE 18 de 2026, actualizada el 13 de mayo. Se mantiene con su metodología y su fuente. [Boletín de DIRESA](https://cdn.www.gob.pe/uploads/document/file/9981004/8139681-sala_situacional_se_18.pdf)

**Línea de tiempo de salud** junta las temperaturas, notas, indicaciones y la fecha del control que la persona guarda en su navegador. El respaldo puede incluir estos datos. La exportación al calendario crea un evento de día completo con la fecha y el título genérico «Control de salud». La ficha de consulta conserva su vista previa y exportación.

**Tarjeta de salud sin internet** descarga un HTML autónomo con los teléfonos 106 y 113, las señales de alarma y los centros del distrito. El sitio también puede mostrar la tarjeta sin internet tras cargar el servicio de caché. Los enlaces de ruta y boletines requieren internet.

## Pruebas

Inicia un servidor HTTP en esta carpeta con `python -m http.server 8771`. Ejecuta `npm run test:syntax`, `python scripts/generar-salud-facil.py --check`, `python tests/test_salud.py` y `python tests/test_salud_facil.py http://127.0.0.1:8771`. Las pruebas usan Playwright con Chromium.
