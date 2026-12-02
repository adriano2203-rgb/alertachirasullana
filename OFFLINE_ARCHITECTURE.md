# Arquitectura offline

La aplicación se distribuye como un solo sitio. `tema.js` aplica tema y modo al cargar el documento. El centro de descargas usa `lite-client.mjs` para conversar con el service worker por MessageChannel. `scripts/paquetes.mjs` construye un manifiesto de rutas públicas y dependencias estáticas con el peso y la huella de cada archivo. Las operaciones de modificación del inventario se ejecutan en serie en el worker y avisan a las demás pestañas.

| Módulo | Disponible en el dispositivo | Requiere conexión |
| --- | --- | --- |
| Orientación | Guías, señales de alarma y números de emergencia. Audios bajo demanda | Consultar avisos vigentes y abrir fuentes externas |
| Intelligence | Cortes públicos incluidos, con sus fechas. Última consulta meteorológica pública guardada | Actualizar datos de fuentes |
| 360 | Perfil de cada distrito guardado, directorios y cortes públicos incluidos | Nuevas consultas y enlaces a servicios externos |
| Atlas | Buscador, filtros, límites distritales y alternativa en listas | Teselas, mapa interactivo y capas que requieren consulta |
| Sentinel | Reglas y archivo. Último corte público consultado, si sigue dentro de su ventana de conservación | Actualizar el corte mediante Cloudflare Pages |
| Alerts | Avisos públicos y preferencias locales. El archivo conserva la vigencia original | Entregas Web Push, lectura y seguimiento privado |
| Connect | Panorama institucional público | Autenticación, MFA y operaciones institucionales |
| Report | Borradores ambientales consentidos | Turnstile, envío, acuse, seguimiento y moderación |
| Academy | Lecciones, evaluaciones y progreso en el dispositivo | Sincronización consentida, evidencias y panel docente |

Los paquetes se conservan al actualizar el service worker. Una descarga interrumpida puede repetirse. En la primera visita sin cobertura se necesita una instalación previa. La capacidad y la retención dependen del almacenamiento del navegador. Borrar los datos de sitio retira descargas y preferencias. Los navegadores que no ofrecen Service Worker mantienen la navegación conectada y muestran el estado de disponibilidad en el centro.
