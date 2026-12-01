# Sistema de diseño de Alerta Chira

## Lenguaje visual

- Usa Manrope y DM Sans para encabezados, controles y lectura. El título de cada módulo debe caber junto a su primera acción en una pantalla de escritorio habitual.
- Usa el verde para identidad, selección y enlaces. Reserva los tonos de urgencia para señales de alarma y atención inmediata.
- Presenta el contenido en el orden de las tareas. En Inicio van primero atención y orientación, luego clima, territorio y avisos. Las acciones urgentes conservan una ruta directa y un nombre accesible.
- Distribuye información y acciones en paneles con tamaños distintos según el contenido. El mapa, la analítica y el formulario tienen composiciones propias.
- La portada usa cartografía de la provincia con una fuente identificada. Los paneles muestran valores publicados o un estado de disponibilidad.

Los componentes compartidos y los tokens de superficie, contraste y movimiento están en `producto.css`. El selector Tema comparte la preferencia entre páginas. El contraste de lectura sigue disponible en Salud fácil.

## Navegación y módulos

| Pantalla | Composición |
| --- | --- |
| Inicio | Acciones sanitarias, pronóstico consentido, cartografía distrital, avisos y accesos directos |
| Inteligencia | Gráfico y comparación juntos en escritorio, filtros arriba y fuentes en los resultados |
| Chira 360 | Ficha por UBIGEO con mapa y acceso rápido a las secciones del perfil |
| Chira Report | Registro y consulta por código en paneles propios. Con el piloto cerrado se ofrece la observación local |
| Territorio | Lienzo Leaflet con límites MEF/INEI y controles laterales de búsqueda, capas y observaciones |
| Clima y prevención | Condiciones del modelo, prevención contextual y banda de siete días |
| Situación sanitaria | Filtros y serie oficial junto a publicaciones de referencia |
| Orientación | Preguntas guiadas, alarmas inmediatas y resultado educativo con sus límites |
| Educación | Ejercicio interactivo compartido con Aprende y previene y guías por tarea |
| Instituciones | Portal privado con acceso y alcance de cada rol. La moderación tiene acceso propio |

En escritorio, la navegación puede contraerse a una columna de iconos con nombres accesibles. En móvil, la franja inferior permite llegar a inicio, orientación, mapa y clima. El diálogo del menú conserva el foco hasta cerrar. La búsqueda global abre con el botón o con Control+K y Comando+K. El catálogo reutiliza los enlaces ya declarados en `ecosistemas.js`, funciona con y sin tildes y filtra en el navegador.

La portada muestra el comunicado oficial incorporado de alcance más amplio que encabeza el catálogo sanitario. Al pulsar «Consultar avisos vigentes» usa el lector existente, cuyo piloto cubre Sullana y Bellavista. El clima y las teselas conservan sus permisos separados. Los límites distritales se sirven con el artefacto y se comparten entre Inicio, Territorio y Chira 360.

## Movimiento y revisión

| Antes | Después | Motivo |
| --- | --- | --- |
| Foto de portada con entrada GSAP y desplazamiento Lenis | Paneles visibles desde la primera pintura y salto nativo con foco al título | La consulta de salud empieza de inmediato y se eliminan dos cargas para efectos de entrada |
| Indicador lateral animado con medidas del DOM | Selección inmediata por color y contraste | Cambiar de vista evita medir la posición de un marcador |
| Flechas en accesos y diálogos por puntero | Flechas de 140 ms en puntero fino, diálogo interrumpible y foco inmediato | La respuesta al puntero indica qué elemento se activa |
| Transiciones de barras de orientación | `scaleX` desde el valor que está visible. Las alarmas se muestran al instante | La continuidad visual ayuda a leer el cambio de una comparación educativa |

El teclado abre el buscador de inmediato. Escape cierra y devuelve el foco al botón. La navegación conserva el foco del encabezado y respeta `prefers-reduced-motion` y la preferencia de lectura. No se aplican efectos que demoren la atención urgente.

## Referencias de diseño

- Jerarquía compacta, selección y bordes suaves. [Linear 2024](https://linear.app/changelog/2024-03-20-new-linear-ui) · [Proceso de diseño de Linear](https://linear.app/now/behind-the-latest-design-refresh) · [Linear 2026](https://linear.app/changelog/2026-03-12-ui-refresh)
- Navegación por tareas y barra lateral adaptable. [Vercel](https://vercel.com/changelog/dashboard-navigation-redesign-rollout)
- Módulos de salud con lectura y acción fáciles de localizar. [Apple Health](https://www.apple.com/health/)
- Lienzo cartográfico junto a las capas, el filtro y el contexto territorial. [WiseTown, página 8](https://wise.town/wp-content/uploads/2024/07/2024_WT_Presentation_ENG.pdf#page=8)
- Indicadores, notificaciones y gráficos como piezas de una vista de decisión. Se usó la documentación oficial porque el video del encargo no abrió en el entorno. [Stripe Dashboard](https://docs.stripe.com/dashboard/basics)

## Verificación

Compila con `npm run build`, sirve `dist` y ejecuta `tests/test_producto.py`, `tests/test_motion.py` y `tests/test_ecosistemas.py` con Playwright para Python. Se revisan los 12 recorridos principales en 320, 390, 768, 1366 y 1920 px. El buscador se prueba con teclado, resultados vacíos y texto largo. Las pruebas de escritorio y móvil se ejecutan en Chromium. La interacción táctil se comprueba con emulación.
