# Modelo de amenazas

| Riesgo | Control | Riesgo residual |
|---|---|---|
| Instrucciones de usuario o documento | Reglas previas, separación de roles, contenido JSON, catálogos públicos y validación posterior | La coincidencia de una cita no prueba que sustente la frase. Revisión humana y activación limitada |
| Acceso a datos clínicos e institucionales | Lectura con binding de archivos públicos. Sin token Supabase o funciones de escritura | Mantener la lista de publicación auditada |
| URL arbitraria y SSRF | Origen de proveedor fijado, inventario de recursos y parámetros por UBIGEO | Los originales editoriales requieren revisión de procedencia |
| XSS | DOM con texto y enlaces HTTPS o locales validados. CSP existente | Revisar nuevas capacidades de renderizado con pruebas dedicadas |
| Automatización y gasto | Origen, invitación, Turnstile, cuota atómica, concurrencia y límites acotados | La cuota de la cuenta se comparte con otros Workers. La compuerta no reemplaza el plan gratuito |
| Exposición de mensajes en telemetría | Sin logs de carga útil ni historial persistente. D1 registra metadatos limitados | Revisar herramientas externas de observabilidad y acceso a D1 |
| Contenido clínico urgente o introducido indirectamente | Orientación local inmediata y revisión antes y después de generar | Reglas no clínicas. Las variaciones lingüísticas requieren evaluación profesional |

Controles realizados de forma defensiva sobre el código propio. La activación pública requiere revisión de las dependencias, del contexto recuperado, del aislamiento del piloto y pruebas con el binding efectivo.
