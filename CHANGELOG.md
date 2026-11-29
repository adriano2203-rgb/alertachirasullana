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
