# Sistema de diseño de Alerta Chira

Esta guía registra decisiones de diseño propias del proyecto. Se apoya en buenas prácticas descritas por Emil Kowalski y conserva los criterios de prevención médica y accesibilidad de Alerta Chira.

## Lenguaje visual

- Estética: institucional moderna, calmada, accesible y seria.
- Verde/teal para identidad y acciones; ámbar/rojo exclusivamente cuando sea apropiado para las advertencias.
- La calculadora comparativa permanece visible, identificable y con límites clínicos cerca del resultado.
- No convertir el sitio en un escaparate de efectos: las animaciones ayudan a localizar cambios de estado, no a persuadir médicamente.

## Arquitectura de información

| Espacio | Herramientas |
| --- | --- |
| Ciudadanía | Directorio de atención, evaluación de síntomas, seguimiento, plan de salud y cuenta personal |
| Inteligencia territorial | Mapa, clima, cifras sanitarias y avisos oficiales |
| Participación comunitaria | Reportes ambientales, propuesta de zonas, brigadas, prevención familiar y Guía del barrio |
| Educación | Salud fácil en tres idiomas, guías, fuentes y ejercicios |
| Instituciones | Portal de colegios, administración por roles, metodología, privacidad y términos |

La portada ofrece las acciones prioritarias y una entrada a cada espacio. Los espacios muestran herramientas en filas con un nombre y una descripción breve. Las vistas originales conservan su dirección y enlazan de vuelta al espacio correspondiente. El menú lateral en pantallas pequeñas es un diálogo modal con cierre mediante Escape.

## Temas

El selector ofrece Sistema, Claro y Oscuro en la navegación principal y en la franja superior de cada página independiente. El navegador conserva solo el nombre de la preferencia y la comparte entre las pestañas del mismo sitio. La opción de contraste de lectura utiliza su propia paleta de alto contraste cuando está activa.

## Portada y movimiento

La portada usa una composición de dos columnas con fondo marfil, texto verde oscuro y títulos en Instrument Serif. Los accesos de atención y evaluación ocupan la primera fila. El plan y la cuenta aparecen debajo. El directorio aparece antes que los datos del distrito en pantallas estrechas.

La fotografía del río Chira conserva el lugar y el crédito en el pie de foto. [Fotografía de LensOfTime en Wikimedia Commons](https://commons.wikimedia.org/wiki/File:R%C3%ADo_Chira.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Elemento | Duración | Comportamiento |
| --- | --- | --- |
| Portada | 280 ms para el título y 400 ms para la foto | GSAP solapa la entrada del texto con una reducción de escala de la imagen. Al volver por puntero, se mueve solo la foto durante 220 ms. |
| Explorar los espacios | 320 ms | Lenis desplaza la página ante un clic explícito y enfoca el título del directorio. El teclado y la preferencia de movimiento reducido saltan al recurso inmediatamente. |
| Filas de herramientas | 110 ms | La flecha acompaña el puntero fino con un desplazamiento de 3 px. |
| Cambio de sección por puntero | 220 ms | Se mueve la vista entrante. En Evaluación se mueve el encabezado. |
| Ficha de consulta y reporte por puntero | Entrada de 240 ms y salida de 160 ms | El diálogo y su fondo se mueven a la vez. |

La navegación cancela la animación anterior y enfoca el encabezado inmediatamente. La portada se mantiene visible durante la carga de scripts. La preferencia de movimiento reducido del sistema o de Alerta Chira desactiva los efectos de portada.

El clima muestra espacios reservados cuando no hay una lectura disponible y la petición sigue activa. Una actualización conserva la última lectura mientras consulta datos nuevos. El mapa muestra «Cargando mapa base» mientras espera las teselas. Las señales de alarma, los textos urgentes y los accesos de atención aparecen de inmediato.

## Experiencia en móvil

- Altura `100dvh` para el contenedor y barra lateral; fallback `100vh`.
- Áreas seguras de notch y barra inferior con `env(safe-area-inset-bottom)`.
- Campos a 16px en dispositivos táctiles para evitar zoom forzoso al enfocar.
- Botones con feedback inmediato `:active`; evitar hover pegajoso.
- Contraste y foco visible; etiquetas largas deben ajustarse sin desbordar.

## Antipatrones rechazados

- `transition: all` en componentes interactivos; efectos innecesarios en cientos de tarjetas.
- Demorar señales de alarma por animaciones.
- Inventar coordenadas GPS de reportes.
- Mostrar reportes no moderados como casos confirmados.
- Guardar respuestas de evaluación sin permiso.

## Casos de prueba

`tests/test_ui_emil.py`: 320–1440px, navegación con foco de encabezados, diálogos, movimiento reducido, texto extremo, y cierre del menú móvil. `tests/test_motion.py` verifica el movimiento, la continuidad al recalcular y el foco con Playwright en Chromium. Estas pruebas usan emulación móvil; **las pruebas sobre un teléfono real siguen pendientes**.

`tests/test_ecosistemas.py` verifica la jerarquía nueva, rutas anteriores, menú móvil, enlaces profundos, temas sincronizados y contraste automatizado.
