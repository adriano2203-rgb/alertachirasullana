# Administrar la privacidad de Alerta Chira

## Uso en la web

**Privacidad y cookies** se abre desde el pie de página. El aviso de Inicio permite mantener solo el almacenamiento necesario o habilitar clima y mapa. En las preferencias se elige cada servicio por separado. También se pueden habilitar desde su sección. La decisión se guarda en el navegador y se aplica en las pestañas del sitio abiertas en ese navegador.

El clima de Open-Meteo y las imágenes del mapa base de OpenStreetMap esperan una elección afirmativa. El catálogo de lugares, los números de emergencia, las fichas de salud y la caché de los recursos locales siguen disponibles con «Solo lo necesario». Los enlaces de Google Maps, WhatsApp y otros proveedores se abren al seleccionarlos.

El portal presenta los términos antes de iniciar sesión. La casilla comprueba una acción afirmativa en esa pantalla. La implementación actual no genera un registro de aceptaciones en Supabase. Los permisos de la cuenta se comprueban en el servidor y las evidencias se guardan en el espacio privado del colegio. Para requisitos específicos de registro o prueba de autorizaciones, define el procedimiento con el responsable antes de tratar datos reales.

## Qué debe completar quien administra el proyecto

1. Identifica a la persona u organización que decide la finalidad y el uso de los datos. Acuerda qué domicilio y canal público usará para atender solicitudes. Puedes dedicar un correo a privacidad. Edita exclusivamente estos campos en `privacidad.html`: `responsable-nombre`, `responsable-domicilio` y `responsable-canal`.
2. Define los destinatarios, lugares de tratamiento y plazos efectivos según la configuración de hospedaje y Supabase. Indica cómo se solicita acceso, corrección o eliminación y cómo se verifica y tramita cada solicitud. Completa el aviso de privacidad con esos datos. La configuración de Supabase y los términos por sí solos no establecen esos plazos.
3. Revisa los documentos `terminos.html` y `privacidad.html` para adecuarlos al uso real del proyecto antes de habilitar la recepción de datos personales. Mientras estén en borrador, usa exclusivamente archivos y cuentas ficticias para probar la recepción de evidencias. Mantén desactivado el envío público de reportes y zonas hasta completar las verificaciones del proyecto.
4. Integra el cambio en GitHub y verifica la publicación de Cloudflare Pages. Verifica los accesos legales, la opción «Solo lo necesario», el permiso separado de clima y mapa y su revocación. Si añades analítica, publicidad u otro proveedor en el futuro, actualiza primero el aviso e implementa su control. Aumenta `version` en `privacidad.js` cuando cambien las finalidades u opciones que requieran pedir una nueva elección.

**Fuentes peruanas.** [Ley N.º 29733](https://www.leyes.congreso.gob.pe/Documentos/Leyes/29733.pdf) · [Reglamento, Decreto Supremo N.º 016-2024-JUS](https://www.gob.pe/institucion/anpd/normas-legales/6554453-n-016-2024-jus) · [Autoridad Nacional de Protección de Datos Personales](https://www.gob.pe/anpd)

## Prueba local

Inicia un servidor HTTP en esta carpeta con `python -m http.server 8782` y ejecuta `python tests/test_privacidad.py`. Playwright comprueba los flujos de aceptación y rechazo, las peticiones a proveedores y la casilla de términos del portal, con proveedores simulados.
