# Guía para agentes que colaboren en Alerta Chira

## Prioridad

Esta es una aplicación educativa de prevención del dengue y leptospirosis. **La precisión de los avisos y las limitaciones clínicas están por encima de la decoración.** Nunca conviertas los porcentajes educativos en probabilidades diagnósticas ni inventes cifras de casos oficiales.

## Skills recomendadas

El autor externo Emil Kowalski publica `https://github.com/emilkowalski/skills`. Para instalar las skills originales en un agente compatible: `npx skills@latest add emilkowalski/skills`. Aplicar, cuando correspondan: `emil-design-eng`, `mobile-native`, `animate`, `review-animations`, `break-ui`, `animation-performance` y `learn-taste`. Revisar la skill oficial antes de utilizarla. Este archivo es orientación propia del proyecto y no sustituye las skills originales.

## Cambios de interfaz

1. Preservar las ocho secciones y la calculadora. No sustituirla por un triaje genérico.
2. Los estados `:hover` decorativos solo se aplican si `(hover:hover) and (pointer:fine)`.
3. Botones y etiquetas clicables deben responder a pulsación; controles táctiles con tamaño cercano o superior a 44px.
4. No bloquear zoom de página. Inputs táctiles a 16px o más.
5. Respetar `prefers-reduced-motion`; evitar transiciones que demoren alertas médicas.
6. Probar el sitio con 320px, 390px, 768px, 1440px, textos largos y listas vacías.
7. Evitar dependencias JS adicionales si CSS nativo resuelve la interacción.
8. No insertar datos de usuarios con HTML sin escapar ni colocar claves privadas en JS público.

## Antes de publicar

Ejecutar `node --check app.js`, `python tests/test_local.py` y `python tests/test_ui_emil.py`; comprobar el mapa, las fuentes externas, la privacidad, el comportamiento offline y Supabase con dos identidades reales antes de habilitar comunidad.

Ver `DESIGN.md`, `EMIL_SKILLS.md` y `LANZAMIENTO.md`.
