## 4.32.0 · Chira AI

- Añade la consulta documental de Alerta Chira con fuentes, historial de visita, datos estructurados y paquete para Lite.
- Implementa el adaptador de Workers AI y un piloto con invitación, Turnstile y presupuesto global en D1.
- Mantiene la generación pública cerrada. [Arquitectura, evaluación y configuración](CHIRA_AI.md).

## 4.31.1 · Corrección cartográfica

- Corrige la política efectiva de referencia de Atlas y migra los mapas base a OpenFreeMap con estilos vectoriales claro y oscuro.
- Separa autorización, carga, fallo, bloqueo y cobertura. La cartografía local sigue disponible ante fallos, en modo Lite o sin WebGL.
- Conserva la preferencia meteorológica y solicita permiso específico para el proveedor cartográfico. [Arquitectura de mapas](MAP_ARCHITECTURE.md).

## 4.30.0 · Chira Open

## 4.31.0 · Chira Core

Reparación verificada del corte Sentinel en Pages, meteorología horaria compartida, mapas navegables con autorización visible, espacios públicos por tarea, controles de estado y descarga privada de sugerencias. Véanse [Chira Core](CHIRA_CORE.md) y [pruebas](CORE_TEST_RESULTS.md).

- Añade Explorar, Catálogo, Laboratorio, Desarrolladores y Transparencia al ecosistema territorial.
- Reúne fuentes públicas con fichas, periodos, filtros, estadísticas y exportación de informes. Conserva cero, ausencia y supresión como estados distintos.
- Publica una API versionada de archivos públicos y una biblioteca documental de recuperación textual para futuros usos.
- Integra un paquete para Chira Lite y documenta métodos, fuentes, licencias y pruebas en [CHIRA_OPEN.md](CHIRA_OPEN.md).

## 4.29.0 · Chira Lite

- Añade preferencias persistentes de Estándar, Lite y Sin conexión. Lite aligera la portada, prioriza las listas de Atlas y carga el mapa a petición.
- Incorpora un centro de descargas con gestión de espacio, cancelación, actualización y selección de distrito. El service worker instala 44 archivos iniciales y conserva los paquetes entre revisiones.
- Permite preparar cursos de Academy y guías sanitarias, abrir perfiles territoriales guardados y consultar antecedentes de Sentinel y cortes públicos fechados.
- Añade borradores ambientales en el dispositivo, reintentos manuales con Turnstile y acuse confirmado por el servidor. Las operaciones privadas siguen sujetas a conexión y permisos.
- Registra los modos, pruebas, métricas y límites en [CHIRA_LITE.md](CHIRA_LITE.md).

## 4.28.0 · Rediseño de navegación y espacios

- Sustituye la barra lateral pública por una navegación horizontal y una barra táctil inferior con el menú Más. Mantiene los enlaces existentes y el contexto de distrito.
- Portada de siete paneles con atención sanitaria, cartografía oficial, clima, avisos, corte epidemiológico fechado, progreso preventivo y Academy.
- Búsqueda aproximada de herramientas y lecciones, resultados agrupados, accesos rápidos e historial local de enlaces abiertos.
- Atlas abre el detalle al lado del mapa en escritorio y compacta los controles en móvil. Los tableros organizan sus filtros y navegación contextual según cada tarea.
- Academy pone el progreso junto al acceso al curso y añade navegación entre las lecciones. Los orígenes y verificaciones se documentan en [DESIGN.md](DESIGN.md).

## 4.27.0 · Chira Academy

- Aula gratuita con siete cursos de prevención, 21 lecciones breves, actividades guiadas, evaluaciones con retroalimentación y referencias oficiales.
- Dashboard del estudiante con progreso, guías descargables y constancias educativas no oficiales. Las lecciones y evaluaciones funcionan sin conexión tras preparar los recursos.
- Brigadas escolares con misiones, agenda por mes, metas, evidencias privadas y reconocimientos colectivos. El panel docente reutiliza las cuentas escolares de Supabase y exige verificación en dos pasos.
- La sincronización de progreso es optativa. La configuración del piloto docente, las pruebas y el tratamiento de datos están en [CHIRA_ACADEMY.md](CHIRA_ACADEMY.md).

## 4.26.0 · Chira Connect

- Espacio institucional con panorama cartográfico, bandeja de incidencias, agenda preventiva, indicadores y gestión de accesos.
- Control por organización, distrito, rol y recurso con verificación en dos pasos, activos y auditoría. Reutiliza Supabase Auth, el Portal de colegios y la operación de Chira Report.
- Las referencias de resolución se conservan por folio. Los investigadores consultan únicamente cortes agregados publicados.
- El despliegue deja el acceso institucional desactivado hasta completar el piloto descrito en [CHIRA_CONNECT.md](CHIRA_CONNECT.md).

## 4.25.0 · Chira Alerts

- Campana global con bandeja reciente, historial filtrable y preferencias por distrito, categoría y horario de silencio en Perú.
- Reúne avisos publicados, archivo de SENAMHI, agenda preventiva, recordatorios y recomendaciones experimentales de Chira Sentinel.
- Prepara la entrega Web Push y el seguimiento privado de Chira Report con Supabase, límites de envío, registros técnicos y revocación. Ambos servicios quedan desactivados hasta su verificación real.
- Conserva la consulta web sin conexión y documenta el flujo de activación en [CHIRA_ALERTS.md](CHIRA_ALERTS.md).

## 4.24.0 · Chira Sentinel

- Tablero ambiental para los ocho distritos con series meteorológicas, fuentes oficiales y recomendaciones preventivas experimentales explicables.
- Reutiliza Chira Intelligence, Chira 360, Chira Atlas y las estadísticas públicas de Chira Report. Los avisos oficiales se muestran por separado y se mantienen los controles comunitarios existentes.
- Motor de reglas con controles de antigüedad y coherencia, historial sin activaciones duplicadas y editor de borradores para revisión en GitHub.
- Actualización meteorológica programada mediante GitHub Actions, con un corte público servido por Cloudflare Pages. Las fuentes, criterios, permisos y pruebas están en [METHODOLOGY_SENTINEL.md](METHODOLOGY_SENTINEL.md).

## 4.23.0 · Chira Atlas

- Visor provincial con ocho capas temáticas, leyenda interactiva, búsqueda del catálogo, agrupación dinámica, filtros, enlaces y alternativa accesible en lista.
- Reutiliza los límites de Chira 360, el directorio RENIPRESS, la Guía del barrio, los cortes de Chira Intelligence y las observaciones públicas moderadas. Incluye hidrografía ODbL, puntos de inundación documentados y avisos fechados de SENAMHI.
- La geolocalización sugiere un distrito en el dispositivo. Los enlaces solo incluyen filtros. Las observaciones se muestran agregadas y su publicación permanece desactivada por configuración.
- Se añadieron pruebas de cartografía, accesibilidad, rendimiento, privacidad y funcionamiento sin conexión. Las fuentes, licencias y limitaciones están en [CHIRA_ATLAS.md](CHIRA_ATLAS.md).

## 4.22.1 · Rediseño de producto

- Inicio reúne atención urgente, orientación, clima, mapa distrital y avisos. La cartografía, las publicaciones y los pronósticos indican su procedencia y disponibilidad.
- Navegación de escritorio contraíble, accesos táctiles y búsqueda global por herramientas con teclado.
- Chira Intelligence muestra el gráfico junto a la comparación distrital. Territorio integra el lienzo cartográfico con búsqueda y capas. Chira Report, Chira 360, Situación sanitaria, Educación e Instituciones tienen composiciones según su tarea.
- Se retiraron de la publicación la foto de entrada y las cargas de GSAP y Lenis para esa portada. Siguen disponibles el movimiento reducido y los temas claro y oscuro.
- El service worker usa la versión del paquete y la huella del artefacto. La navegación sin conexión conserva las rutas limpias de Cloudflare Pages y las cabeceras de seguridad. Se conservaron las rutas, los permisos de proveedores, los controles de cuenta y el estado desactivado de la comunidad.
- Se incorporaron pruebas de búsqueda, foco, capas, anchos extremos y navegación. Se comparó el resultado con capturas de la versión 4.22.0.

## 4.22.0 · Chira 360

- Se añadieron perfiles para los ocho distritos de Sullana, con enlaces directos por UBIGEO, selector persistente y acceso desde Inteligencia territorial y Chira Intelligence.
- Cada perfil reúne población del Censo 2017, mapa de referencia, establecimientos del directorio RENIPRESS, cortes epidemiológicos, evolución histórica, clima actual y pronóstico de siete días, avisos, campañas y recomendaciones preventivas.
- La ubicación es voluntaria. Se compara con los límites distritales en el dispositivo y se guarda solo el distrito elegido. Los perfiles indican los períodos, las fuentes y las faltas de cobertura.
- Chira 360 comparte el conector y la caché de Open-Meteo, el catálogo, las series y los gráficos de Chira Intelligence. Usa los avisos del piloto de Sullana y Bellavista y respeta la configuración de publicación de observaciones moderadas.
- El mapa, el directorio y las series incorporadas se pueden consultar sin conexión tras la descarga inicial. Las pruebas cubren los ocho perfiles, ubicación, enlaces, caché compartida, fuentes interceptadas y accesibilidad móvil.

## 4.21.0 · Chira Report

- Registro centralizado con código privado, descripción, distrito, tipo, ubicación aproximada opcional y evidencia fotográfica re-encodificada.
- Bandeja de moderación con sugerencias de duplicado, control de estados, autorización institucional por distrito, MFA AAL2 y auditoría.
- Estadísticas mensuales selladas por distrito y tipo con supresión de grupos pequeños. El piloto y la publicación permanecen desactivados por defecto.
- La publicación se gestiona mediante GitHub y Cloudflare Pages. El manifiesto `release.json` identifica el commit compilado.

## 4.20.0 · Chira Intelligence

- Se añadió un tablero distrital con series oficiales de dengue y leptospirosis, comparaciones de cobertura, filtros y descarga CSV.
- El pronóstico de Open-Meteo muestra hora de consulta y de modelo, con autorización, actualización periódica y caché temporal.
- El entorno incorpora el escenario de exposición a inundaciones del plan municipal, documentos de SIGRID y observaciones históricas de SENAMHI.
- El catálogo editorial se valida al importar y al compilar. Su documentación identifica las fuentes y el procedimiento de actualización.

## 4.19.0 · Navegación hacia Alerta Chira 5.0

- La portada prioriza la orientación ante síntomas y el acceso a atención. El directorio agrupa las herramientas en Ciudadanía, Inteligencia territorial, Participación comunitaria, Educación e Instituciones.
- Las rutas anteriores conservan su dirección y muestran un enlace a su espacio. En Participación comunitaria, los accesos directos abren el formulario de reporte o llevan al selector de zonas.
- El tema claro, oscuro o del sistema se guarda en el navegador y se aplica también en Salud fácil, la guía del barrio, el directorio, Mi plan, el portal y las páginas legales.
- El menú móvil contiene el foco mientras está abierto y lo devuelve al botón al cerrar con Escape. Las rutas enfocan su encabezado y las transiciones breves respetan el movimiento reducido.
- Se añadió una suite de regresión para la navegación, los anchos móviles, el tema y el contraste en los estados públicos.

## 4.18.0 · Consolidación tecnológica

- Los reportes y las actividades se guardan con relectura y bloqueo entre pestañas en navegadores con Web Locks. Los límites se comprueban antes de guardar y restaurar.
- El seguimiento queda en memoria. Las copias de seguimiento, la ficha y los respaldos con datos privados usan AES-GCM y una contraseña. Se puede recuperar un historial de versiones anteriores de forma explícita.
- La publicación genera un identificador de artefacto y un catálogo offline. Se descarga el audio de la guía visitada por demanda y la lógica del mapa se carga al entrar en Territorio.
- El build valida el contenido público y usa una configuración de cabeceras. Los endpoints comprueban el tipo de solicitud y los datos antes de escribir.
- Mejoró el contraste de las vistas interiores, el foco visible y las áreas táctiles. Se añadieron regresiones automatizadas de persistencia, cifrado, acceso offline, formularios y accesibilidad.

## 4.17.1 · Verificación en dos pasos

- El portal retoma una configuración de autenticador pendiente y ofrece una clave copiable para configurarlo desde un mismo teléfono.
- El QR se codifica para el navegador y el campo admite códigos de seis dígitos pegados con espacios.

## 4.17.0 · Portada de Alerta Chira

- Nueva composición de la portada, navegación y jerarquía de recursos de salud.
- GSAP organiza la entrada de la portada. Lenis anima el salto explícito a recursos.
- Las tarjetas de recursos incorporan un foco luminoso para el puntero. El ajuste de movimiento reducido desactiva estos efectos.

## 4.16.1 · Ficha de consulta

- La ficha de consulta se limpia al cambiar de modo de seguimiento o restaurar la pestaña.

## 4.16.0 · Seguridad y privacidad

- El acceso a la administración requiere un código de una app autenticadora.
- El registro personal verifica un reto firmado y aplica límites separados a los intentos y a las altas completadas.
- El portal valida el formato de las evidencias antes de guardarlas y controla la capacidad por colegio.
- El seguimiento de salud es temporal por defecto. Los respaldos excluyen datos sensibles salvo inclusión expresa.
- Netlify publica una carpeta de archivos web y usa una versión actualizada de Supabase JS.

## 4.15.1 · Accesos de cuenta

- Inicio muestra «Iniciar sesión» y «Crear cuenta» a visitantes. Con sesión activa ofrece «Mi cuenta».

## 4.15.0 · Cuentas personales

- Registro público con nombre de usuario y contraseña desde Inicio.
- Inicio de sesión con Turnstile y sincronización privada del plan semanal.

## 4.14.0 · Mi plan de salud

- Lista semanal de tareas para prevenir el dengue y la leptospirosis, con avance guardado en el navegador.
- Descarga de un recordatorio semanal para el calendario.
- Cuenta personal y sincronización privada preparadas en Supabase para habilitar cuando se verifique el correo.

## 4.13.0 · Avisos de salud por distrito

- Panel de administración con borradores, vista previa de las dos versiones, publicación y retiro.
- Lista pública de avisos vigentes en Salud hoy en mi distrito y Salud fácil. El piloto cubre Sullana y Bellavista.
- Fichas con fuente oficial, fecha de la fuente, vigencia del listado y una acción en lenguaje claro.

## 4.12.0 · Privacidad y términos

- Aviso inicial y preferencias editables para permitir o retirar el acceso al clima y al mapa base por separado.
- Términos de uso, aviso de privacidad y aceptación separada al entrar al portal de colegios.
- Fuentes tipográficas locales, páginas legales disponibles en caché e instrucciones para identificar al responsable y definir los plazos efectivos.

## 4.11.0 · Necesito atención ahora

- Acceso desde Inicio y la página de salud a contactos de emergencia y fichas de atención rápida por distrito en Salud fácil.
- Fichas iniciales para el Hospital de Especialidades Sullana y el Centro de Salud Bellavista, con teléfono, ruta, servicio documentado, horario publicado y fechas de la fuente y de revisión.
- Las fichas distinguen las condiciones de acceso pendientes de confirmación y enlazan al directorio para los demás distritos.

## 4.10.0 · Idiomas y apoyos en Salud fácil

- Guía en español, inglés y portugués con audios y transcripciones en los tres idiomas.
- Selector de idioma con el distrito conservado y preferencia guardada.
- Opciones de lectura, audio, controles táctiles ampliados, guía en pasos cortos y mensaje para pedir ayuda.
- Acceso a un video oficial con interpretación en Lengua de Señas Peruana y recursos del MINSA en lenguas originarias.

## 4.9.0 · Salud fácil

- Guía de salud en lenguaje claro con señales de alarma, prevención del dengue y la leptospirosis, y tres audios acompañados de texto.
- Accesos directos al SAMU, orientación telefónica y escrita del MINSA y directorio por distrito.
- Tamaño de texto y contraste compartidos entre las vistas de salud. Preferencia de movimiento reducido disponible también en el inicio.
- Guía, directorio y audios disponibles sin conexión después de preparar la caché.

## 4.8.0 · Mapa y zonas moderadas

- Búsqueda local de calles, barrios, lugares y coordenadas en el mapa de Sullana.
- Selección de cuadrículas aproximadas para proponer posibles zonas de riesgo ambiental.
- Moderación por el administrador y publicación exclusiva de zonas aprobadas.
- Filtros por categoría, revisión de propuestas propias y retiro de zonas publicadas.

## 4.7.0 · Portada y movimiento

- Portada con una fotografía de El Cucho y entradas coordinadas del título, la imagen y los accesos principales.
- Transiciones direccionales entre apartados y apertura de la ficha de consulta con el puntero.
- Estados de espera del pronóstico y del mapa ligados a peticiones reales.
- Soporte para movimiento reducido y acceso inmediato a alertas y teléfonos de salud.

## 4.6.1 · Verificación antibots

- CAPTCHA de Cloudflare Turnstile en el acceso a colegios y administración, con validación del token en Supabase Auth al activar la protección.
- El portal y las sesiones anónimas configuradas comparten la carga del widget. El CAPTCHA se adapta a pantallas estrechas y permite reintentar tras un bloqueo o una caducidad.

## 4.6.0 · Salud por distrito

- Portada sanitaria con publicaciones verificadas y canales RSS por distrito.
- Horarios y teléfonos de RENIPRESS, con filtros de horario y servicios documentados.
- Evolución semanal del dengue y cortes acumulados de leptospirosis con fuentes.
- Línea de tiempo privada de salud y exportación del control al calendario.
- Tarjeta pública del distrito descargable para consultarla sin internet.

## 4.5.0 · Atención y seguimiento de salud

- Acceso a un directorio de salud para los ocho distritos de Sullana. Las señales de alarma muestran el acceso al directorio y al 106 antes de calcular la orientación.
- Ficha de consulta con vista previa, descarga, impresión y la opción de compartir cuando el navegador la ofrece.
- Registro local de indicaciones y fecha del próximo control, con exportación, restauración y borrado.
- Situación sanitaria con enlaces a fuentes oficiales y un corte histórico de DIRESA Piura con semana y fecha visibles.

## 4.4.0 · Guía del barrio

- Guías para inundación, recipientes con agua estancada y almacenamiento durante cortes.
- Agenda con estados de convocatorias, directorio en lista y mapa, biblioteca de fichas y audios, e historial con fuentes.
- Recordatorio personal en formato ICS, historial filtrado en CSV y consulta de fichas y audio sin conexión.

## 4.3.0 · Portal privado de colegios

- Acceso institucional y administración separados. Cada colegio tiene su propio espacio para fotos, videos y documentos.
- Archivos privados en Supabase Storage. Acceso validado en el servidor por colegio.
- Instrucciones de activación en PORTAL_COLEGIOS.md.

## 4.2.1 · Mapa, ubicación y clima

- Leaflet usa archivos locales y mantiene los elementos del mapa dentro de su área. «Mi ubicación» centra un punto aproximado y avisa si el permiso falla. Google Maps se abre desde un enlace explícito.
- El pronóstico muestra los datos del centro distrital, la hora del modelo en Perú, la sensación térmica y la probabilidad máxima diaria de lluvia. Inicio toma la lluvia del día vigente.
- La animación del río vuelve a ejecutarse al regresar a Inicio. Los archivos actualizados tienen una versión nueva de caché.

# Cambios 4.1 (21-11-2026)

- Se impide el falso «guardado correctamente» si localStorage falla.
- Confirmaciones persistentes para reportes, seguimiento, brigadas y listas de prevención.
- Restauración conservadora de IDs remotos válidos; los envíos importados pendientes requieren nueva autorización.
- Borrado global remoto verificable con sesión original y cierre de sesión local (si la comunidad está activa).
- Comunidad desactivada por defecto (sin backend real conectado).
- Botón manual para sincronización y requisito de Turnstile para nueva sesión anónima.
- Esquema SQL con bitácora de moderación y scripts operativos.
- Página de privacidad y checklist de preproducción.
- Versión fijada del SDK; revisión de CSP y caché PWA.

## Limitaciones conocidas

- Sin proyecto real de Supabase no hay evidencia de sincronización A→B ni de RLS real.
- Los resultados de la calculadora NO son validados clínicamente.
- Inicios de sesión anónimos no se trasladan entre dispositivos automáticamente.
- Usuarios que borraron antes su sesión o restauran una copia de otra sesión pueden requerir intervención del responsable para localizar/eliminar observaciones remotas.
- API meteorológica y mapas requieren conexión; el clima no mide riesgo clínico.

## 4.2 — refinamiento de experiencia con skills de diseño

- Aplicados principios de diseño e interacción de la colección pública `emilkowalski/skills`, sin instalar o copiar el repositorio original.
- Nuevo feedback de pulsación, hover condicionado a mouse, diseño táctil, safe areas y controles de 44 px.
- Mejoradas las transiciones de vistas y diálogo, con desactivación cuando el usuario pide movimiento reducido.
- El foco pasa a los encabezados al cambiar de módulo y vuelve al activador al cerrar el diálogo de reportes.
- Mejor tratamiento de textos extensos; ver pruebas de interfaces extremas.
- Cache PWA versión 4.2 y guía para instalar skills originales en agentes.
