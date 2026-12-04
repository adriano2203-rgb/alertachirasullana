# Arquitectura de Chira AI

1. La página `chira-ai.html` consulta el estado del servicio. El lector identifica el modo en el encabezado y en cada respuesta. El historial vive en memoria.
2. La consulta documental reutiliza el índice de Chira Open. La capa de seguridad compartida se aplica antes de decidir si se hace una solicitud.
3. `POST /api/ai/chat` comprueba origen, fase, invitación, esquema, contenido, Turnstile y cancelación. Las consultas que necesitan orientación inmediata se resuelven sin IA.
4. La función lee recursos del binding `ASSETS`. Open-Meteo usa el mismo conector de Chira Intelligence. El servidor reserva cuota antes de enviar una solicitud acotada a `AI`.
5. La respuesta del modelo se interpreta como JSON de texto y referencias ordinales. La salida inválida conserva la respuesta documental. El navegador crea nodos y enlaces mediante DOM. Las tablas se forman a partir de los valores del servidor.

| Ruta | Efecto |
|---|---|
| GET /api/ai/status | Estado técnico según entorno. Expone la sitekey pública únicamente cuando se habilita |
| GET /api/ai/capabilities | Capacidades de lectura, idiomas y máximo de contexto |
| POST /api/ai/chat | Consulta autorizada con límite de tamaño y respuesta no cacheable |

El presupuesto de ejecución vive en una base D1 dedicada. Supabase conserva los módulos y el control de acceso existentes. La integración no añade permisos, migraciones ni acceso privado en Supabase. El worker conserva su inventario explícito y actualiza el paquete local con el artefacto compilado. Las rutas de IA quedan fuera de su caché de ejecución.

Se conserva HTML, CSS y JS nativo. Para la estructura del compositor y fuentes se consultaron el catálogo de 21st.dev y las referencias de conversación provistas. Se implementaron elementos propios sobre los tokens y fuentes locales del proyecto, sin importar código de terceros para la interfaz. El catálogo no aportó una licencia común a todos los componentes y no había un MCP de 21st.dev conectado. Los gestos de enfoque y el estado de actividad usan el criterio de Emil Kowalski. Se usó Impeccable para mantener la densidad visual de las pantallas de operación.

[Bindings en Pages](https://developers.cloudflare.com/pages/functions/bindings/) · [Catálogo de componentes](https://21st.dev/community/components).
