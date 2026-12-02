# Diseño de Alerta Chira · 4.28.0

El sistema usa Manrope para títulos y DM Sans para lectura. El verde esmeralda identifica selección, enlaces y controles. Las superficies neutras tienen una variante clara y otra oscura. Los tonos cálidos señalan urgencias sanitarias. Los datos conservan su fuente y su fecha de corte.

## Navegación y composición

| Vista | Decisión de diseño |
| --- | --- |
| Inicio | Siete paneles de ancho variable. Orientación y mapa ocupan el primer nivel. Clima, avisos y vigilancia ocupan el segundo. Prevención y Academy cierran la portada. |
| Navegación pública | Cinco secciones en el encabezado de escritorio. Los menús secundarios agrupan herramientas menos frecuentes. En pantallas de hasta 850 px, la barra inferior muestra Inicio, Salud, Territorio, Comunidad y Más. |
| Buscador | El diálogo se abre con el botón, Control+K o Comando+K. Las coincidencias exactas preceden a las aproximadas. Se puede navegar con flechas, abrir con Enter, salir con Escape y borrar el historial de enlaces abiertos. |
| Chira Atlas | Lienzo Leaflet, búsqueda y acciones flotantes, capas con filtros plegables y panel lateral de detalle en escritorio. En móvil el detalle ocupa un panel compacto. Conserva lista accesible, GPS voluntario, pantalla completa y enlaces de estado. |
| Chira Intelligence | Selección de distrito y navegación contextual junto a la serie oficial, los filtros de semana y la comparación distrital. La tabla y el CSV siguen disponibles. |
| Chira Sentinel | Resumen de alcance, elección de distrito, recomendaciones experimentales y condiciones meteorológicas. Los avisos de las autoridades mantienen su sección propia. |
| Chira Connect | Navegación y espacio de trabajo institucional con mapa, agenda, incidencias y controles según los permisos disponibles. |
| Administración | La interfaz de moderación agrupa el acceso, el estado y la bandeja. Enlaces contextuales llevan a colegios y avisos o al editor de reglas de Sentinel. |
| Chira Academy | El inicio sitúa avance y acceso a la primera actividad en el mismo nivel. Las tarjetas comunican estado y duración. Cada lección permite pasar entre sus tres pasos y conserva la evaluación y el panel docente. |

El dato de dengue de la portada procede de la serie distrital del boletín subregional que ya usa Alerta Chira. Se muestra la cifra de la semana publicada con su enlace. Las condiciones meteorológicas y el mapa base conservan consentimientos independientes. Las capas de Atlas siguen mostrando sus fuentes y disponibilidad.

## Referencias de 21st.dev

Las piezas se adaptaron a la arquitectura existente mediante HTML, CSS y JavaScript. Las fichas, fuentes e instrucciones del catálogo se consultaron durante la implementación. Atlas conserva Leaflet y sus archivos de cartografía oficiales.

| Componente | Aplicación |
| --- | --- |
| Bento Grid · Kokonut UI | Cuadrícula responsive con paneles de dos escalas y contenido operativo. [Ficha](https://21st.dev/@kokonutd/components/bento-grid) · [Registro original](https://kokonutui.com/r/bento-grid.json) · [Licencia MIT](https://github.com/kokonut-labs/kokonutui) |
| Tab Navbar · Spectrum UI | Navegación horizontal, desplegables y utilidades compactas. [Ficha](https://mcp.21st.dev/@arihantcodes_1f7b8c4d/components/tab-navbar) · [Registro original](https://ui.spectrumhq.in/r/tab-navbar.json) |
| Tabbar V2 · f0rextasy | Indicador deslizante de cinco posiciones con áreas seguras y alternancia inmediata por teclado. [Ficha y licencia MIT](https://dev.21st.dev/@f0rextasy/components/tabbar-v2) · [Código](https://raw.githubusercontent.com/F0Rextasy/bigbullui/main/src/components/ui/tabbar-v2.tsx) |
| Command Menu · pmalay694 | Diálogo de búsqueda, agrupación, accesos rápidos y navegación con flechas. [Ficha y licencia MIT](https://21st.dev/pmalay694/command-menu) |
| App Dashboard Shell · Isaiah Bjork | Grilla contextual para Intelligence, Sentinel y Moderación. Connect aplica los mismos tokens a su panel de trabajo. [Ficha y licencia MIT](https://mcp.21st.dev/@isaiahbjork/components/app-dashboard-shell) · [Registro original](https://ui.isaiahbjork.com/app-dashboard-shell.json) |
| Interactive Map · lovesickfromthe6ix | Referencia para el lienzo, los marcadores y el inspector. [Ficha y ejemplo](https://21st.dev/@lovesickfromthe6ix/components/interactive-map) |
| Card, Progress, Tabs · shadcn/ui | Tarjetas de cursos, indicadores nativos y navegación entre lecciones. [Card](https://21st.dev/@shadcn/components/card) · [Progress](https://docs.21st.dev/@shadcn/components/progress) · [Tabs](https://mcp.21st.dev/@shadcn/components/tabs) |

Los registros de React sirvieron para revisar estructura, estados e interacción. Los patrones se implementaron de forma independiente. El MCP de 21st.dev no estaba disponible en el entorno.

## Movimiento y verificación

| Antes | Después | Motivo |
| --- | --- | --- |
| Barra lateral común para el sitio público | Menú horizontal y barra inferior con desplazamiento del indicador en 170 ms por puntero | El borde activo muestra la ubicación con una transición breve. Teclado y movimiento reducido cambian de estado de inmediato. |
| Directorio adicional en la portada | Paneles funcionales, accesos de sección y búsqueda con historial local | Menos accesos duplicados y mejor visibilidad de funciones secundarias. |
| Detalle de Atlas sobre el lienzo | Inspector lateral en escritorio y panel inferior compacto en móvil | Los límites y marcadores permanecen disponibles al consultar una ficha. |
| Progreso de Academy debajo de la portada | Progreso junto al inicio del curso y navegación contextual en cada lección | El usuario puede retomar una actividad y consultar su avance desde la primera pantalla. |

Impeccable se usó para jerarquía y densidad de las interfaces. Las skills de Emil Kowalski `mobile-native` y `emil-design-eng` guiaron las áreas seguras, el foco, las transiciones y la reducción de movimiento. Playwright generó capturas comparativas a 320, 390, 768, 1366 y 1920 px y ejecutó regresiones de navegación, accesibilidad, persistencia y carga. Las comprobaciones táctiles se ejecutaron con emulación de Chromium. Supabase y Turnstile conservan la configuración y las condiciones de los pilotos existentes.
