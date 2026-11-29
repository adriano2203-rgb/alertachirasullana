# Sistema de diseño — Alerta Chira 4.7

Esta guía registra decisiones de diseño propias del proyecto. Se apoya en buenas prácticas descritas por Emil Kowalski y conserva los criterios de prevención médica y accesibilidad de Alerta Chira.

## Lenguaje visual

- Estética: institucional moderna, calmada, accesible y seria.
- Verde/teal para identidad y acciones; ámbar/rojo exclusivamente cuando sea apropiado para las advertencias.
- La calculadora comparativa permanece visible, identificable y con límites clínicos cerca del resultado.
- No convertir el sitio en un escaparate de efectos: las animaciones ayudan a localizar cambios de estado, no a persuadir médicamente.

## Portada y movimiento

La portada usa una fotografía del río Chira cerca de El Cucho, Sullana. Se conserva la atribución en la imagen. La foto se redimensionó, se convirtió a WebP y se recorta con CSS según el tamaño de la pantalla. [Fotografía de LensOfTime en Wikimedia Commons](https://commons.wikimedia.org/wiki/File:R%C3%ADo_Chira.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Elemento | Inicio | Duración | Movimiento y relación |
| --- | --- | --- | --- |
| Título y descripción de Inicio | 0 ms | 390 ms | Entrada de 16 px y aumento de opacidad. Guían la lectura. |
| Fotografía de Inicio | 0 ms | 520 ms | Asienta la escala desde 1.08 en paralelo al título. |
| Accesos de Inicio | 55 ms | 340 ms | Entran desde 8 px junto al título, con solapamiento. |
| Cambio de sección por puntero | 0 ms | 220 ms | La sección entra desde 16 px del lado correspondiente. En Evaluación se mueve el encabezado. |
| Ficha de consulta y reporte por puntero | 0 ms | Entrada de 240 ms y salida de 160 ms | El diálogo y el fondo se mueven a la vez. |

En el regreso a Inicio, el texto entra en 220 ms y la foto se asienta en 360 ms. Una nueva navegación cancela la transición anterior. El encabezado recibe el foco de inmediato. La navegación por teclado y la preferencia de movimiento reducido muestran el estado final.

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
