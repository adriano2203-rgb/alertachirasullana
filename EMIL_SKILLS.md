# Emil Kowalski — integración de skills en Alerta Chira

**Repositorio oficial:** https://github.com/emilkowalski/skills  
**Catálogo:** https://aiforui.dev/skills  
**Estado:** se consultaron las skills de desarrollo durante la implementación. Los cambios están en HTML, CSS y JavaScript y se verificaron con Playwright.

## Revisión de movimiento

| Skill o herramienta | Aplicación |
|---|---|
| Emil Kowalski · `animate` y `choreograph` | El gráfico del río conduce la entrada. Título y acción permanecen disponibles. Menú y fondo entran juntos. |
| Emil Kowalski · `animation-performance` | Las barras usan `scaleX` y retoman el movimiento desde el valor visible al recalcular. |
| Impeccable · `animate` | Captura por fotogramas de entrada y salida del formulario con movimiento normal y reducido. |
| Playwright | El MCP recorre Inicio y la evaluación. Las pruebas de regresión cubren teclado, puntero, toque, movimiento reducido y alertas. |

Para repetir las pruebas, ejecuta `python -m http.server 8765` desde la raíz y, en otra terminal, `python tests/test_motion.py`. Las pruebas requieren Playwright para Python y Chromium en `/usr/bin/chromium`.

## Instalar las skills ORIGINALES en un agente compatible

Con Node.js y acceso a Internet, abre una terminal en la raíz del proyecto y ejecuta:

```bash
npx skills@latest add emilkowalski/skills
```

El instalador permite seleccionar el agente y skills disponibles. Revisa el contenido antes de aprobar instalaciones externas. Es el comando de instalación publicado por el autor; no es obligatorio para abrir la web ni desplegarla en Netlify.

### Skills prioritarias para Alerta Chira

| Skill oficial | Aplicación en esta versión |
|---|---|
| `emil-design-eng` | Estados de presión, jerarquía de botones, componentes y enfoque cuidadoso de animaciones |
| `mobile-native` | Tap highlight, touch-action, alturas `dvh`, áreas seguras e inputs de 16px en táctil |
| `animate` | Transiciones breves y con propósito; evitar movimientos en decisiones médicas |
| `review-animations` | Quitar hover ornamental de superficies en pantallas táctiles y respetar movimiento reducido |
| `animation-performance` | Animar preferentemente opacidad y transform, no alto/ancho o sombras pesadas |
| `break-ui` | Pruebas para 320 px, texto largo, navegación y formatos difíciles |
| `learn-taste` | Documentar criterios específicos del proyecto en `DESIGN.md` |

**No son plugins para visitantes:** no se muestra una pantalla llamada “Skills de Emil” en la web. Estas habilidades guían cómo se desarrolla y audita la interfaz.

## Qué cambió en 4.2

- `styles.css`: pulsación táctil, soporte de viewport dinámico, iOS input zoom, safe areas, microtransiciones y movimiento reducido.
- `app.js`: al cambiar de sección, el foco se mueve al nuevo título para lectores de pantalla; el diálogo devuelve el foco al control de apertura.
- `index.html`: mejoras de estados accesibles y versión 4.2.
- `sw.js`: caché 4.2 para que una PWA anterior no muestre la versión equivocada.
- `tests/test_ui_emil.py`: suite local de verificación de navegación y casos extremos.

## Qué se mantiene sin cambios

Calculadora dengue/leptospirosis, metodología y límites educativos, registros privados `localStorage`, módulos de mapa y clima, y modelo seguro de Supabase (desactivado por defecto). No se activan reportes comunitarios sin pruebas reales de permisos y moderación.

## Limitaciones

No se probó con dispositivos iOS/Android físicos ni con Supabase de producción. Los servicios externos pueden no cargar en la simulación local. Se recomienda una prueba posterior sobre HTTPS/Netlify.
