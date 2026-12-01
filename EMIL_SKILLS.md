# Emil Kowalski — integración de skills en Alerta Chira

**Repositorio oficial:** https://github.com/emilkowalski/skills  
**Catálogo:** https://aiforui.dev/skills  
**Estado:** se consultaron las skills de desarrollo durante la implementación. Los cambios están en HTML, CSS y JavaScript y se verificaron con Playwright.

## Aplicación en 4.22.1

| Skill original | Decisión en el producto |
| --- | --- |
| `emil-design-eng` | Estados de presión, flechas breves en puntero fino y jerarquía de acciones sanitarias |
| `mobile-native` | Navegación inferior con área segura, controles táctiles y campos legibles |
| `animate` | Movimiento en cambios ocasionales de contexto y respuesta por puntero |
| `review-animations` | Auditoría antes y después de la portada, selección de navegación, diálogos y barras |
| `animation-performance` | Eliminación de GSAP y Lenis de la portada. Se evita medir un marcador lateral en cada ruta |
| `break-ui` | Texto largo, resultados vacíos y casos con 500 reportes en Chromium |
| `learn-taste` | El encargo define las reglas documentadas en [DESIGN.md](DESIGN.md) |

Ejecuta `npm run build` y `python -m http.server 8871 -d dist`. En otra terminal, ejecuta `python tests/test_motion.py http://127.0.0.1:8871` y `python tests/test_producto.py http://127.0.0.1:8871`. Usa Chromium instalado por Playwright o indica su ejecutable en `CHIRA_CHROMIUM`.

## Instalar las skills ORIGINALES en un agente compatible

Con Node.js y acceso a Internet, abre una terminal en la raíz del proyecto y ejecuta:

```bash
npx skills@latest add emilkowalski/skills
```

El instalador permite seleccionar el agente y skills disponibles. Revisa el contenido antes de aprobar instalaciones externas. Es el comando de instalación publicado por el autor; no es obligatorio para abrir la web ni publicarla en Cloudflare Pages.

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
