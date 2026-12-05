# Configuración del piloto en Cloudflare Pages

En la rama de Preview, los bindings `AI` y `CHIRA_AI_QUOTA`, el hostname y los ajustes públicos se declaran en `wrangler.toml`. El dashboard los muestra como solo lectura. En **Settings → Preview → Variables and secrets**, guarda los valores privados como **Secret**. Después de guardarlos, vuelve a desplegar esta rama. No copies secretos al repositorio ni alteres Production.

1. Mantén el proyecto actual de Pages. Confirma `npm run build`, directorio `dist` y plan gratuito. Usa Preview como entorno. El host de la rama permite repetir pruebas sin cambiar de URL al hacer push.
2. En la configuración del proyecto, añade un binding de Workers AI llamado **AI** para Preview. Crea una base D1 exclusiva para Chira AI y ejecuta el contenido de `server/chira-ai/quota.sql` en su consola. Vincúlala con el nombre **CHIRA_AI_QUOTA**. Usa otra base si en el futuro se configura Production.
3. Configura un widget Turnstile para el hostname exacto de Preview, sin esquema ni ruta. Añade la sitekey como variable `CHIRA_AI_SITE_KEY` y la clave secreta como secreto cifrado `CHIRA_AI_TURNSTILE_SECRET`. Se verifican la acción `chira_ai_chat` y el hostname.
4. Configura Preview con las variables siguientes. Genera identificadores aleatorios independientes para las dos claves secretas, con al menos 32 caracteres de los conjuntos indicados. Entrega la invitación por un canal privado separado al grupo autorizado.

| Nombre | Valor inicial o tipo |
|---|---|
| CHIRA_AI_HOST | Hostname exacto de Preview, por ejemplo `chira-ai-4-32-0.alertachirasullana.pages.dev` |
| CHIRA_AI_PHASE | `private` para desarrollo o `pilot` para el grupo autorizado |
| CHIRA_AI_ENABLED | `true` solo cuando se quiera comenzar la prueba controlada |
| CHIRA_AI_PAUSE | `false` en funcionamiento y `true` para pausa |
| CHIRA_AI_MODEL | `@cf/google/gemma-4-26b-a4b-it` |
| CHIRA_AI_DAILY_BUDGET | `1600` Neuronas estimadas inicialmente |
| CHIRA_AI_PILOT_KEY_NEXT | Invitación vigente de Preview mientras `CHIRA_AI_PILOT_USE_NEXT=true`. Usa entre 32 y 128 caracteres alfanuméricos, guion o subrayado |
| CHIRA_AI_HASH_KEY | Secreto independiente para HMAC, mismo formato |

5. Redespliega Preview. Abre `/api/ai/status` y confirma la fase y `generative`. Ese estado comprueba la configuración, no que el modelo haya respondido. En Chira AI, abre Opciones, ingresa la invitación, autoriza el procesamiento y completa Turnstile. Empieza con los casos sintéticos `prevencion-08` y `prevencion-06` de `tests/fixtures/chira-ai-evaluation.json`. Confirma `answer.mode === "generative"` en la API, comprueba que cada cita respalde su frase y coteja la latencia y el resultado `accepted` en D1. Una respuesta documental no cuenta como inferencia. Registra textos sintéticos solamente en la evaluación.
6. Si necesitas revisar consumo, en la consola de D1 consulta `SELECT day,outcome,count(*),sum(reserved),sum(input_tokens),sum(output_tokens),avg(duration_ms) FROM ai_reservations GROUP BY day,outcome ORDER BY day DESC;`. Compara con las Neuronas del panel. Repite con el mismo conjunto si se añade otro candidato verificado.
7. Mantén Production con `CHIRA_AI_ENABLED=false` durante el piloto. La fase `public` requiere `CHIRA_AI_REVIEW_TECHNICAL=approved`, `CHIRA_AI_REVIEW_PRIVACY=approved` y `CHIRA_AI_REVIEW_HEALTH=approved`, después de la aprobación real registrada, además de los bindings y el hostname de producción. Configura el widget de Production para ese hostname. Verifica de nuevo la ruta y cuota.
8. Para detener el servicio, configura `CHIRA_AI_PAUSE=true` y redespliega el entorno. Comprueba `generative:false`. Ante una exposición de secretos, revoca el código de piloto y rota las claves desde Cloudflare. Si no habrá nuevos usos, purga metadatos expirados con `DELETE FROM ai_reservations WHERE day < CAST(unixepoch()/86400 AS INTEGER)-7;` y elimina claves de días cerrados. Programa esa limpieza según la retención institucional.

Los valores secretos se introducen en la configuración cifrada de Cloudflare. La configuración por defecto del repositorio deja disponible la consulta documental.

[Bindings de Pages](https://developers.cloudflare.com/pages/functions/bindings/) · [Turnstile Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

## Búsqueda web optativa (solo Preview)
Con una cuenta Tavily gratuita, guarda la clave directamente como secreto `TAVILY_API_KEY` de Preview; nunca en GitHub. La opción se habilita únicamente en fase privada, con los controles de invitación y Turnstile existentes. Solo se envía la pregunta marcada para búsqueda, sin historial ni identificadores. Los temas de salud y datos privados no se envían a Tavily. Cada consulta usa como máximo una búsqueda básica, sin respuestas automáticas de Tavily ni lectura directa de URLs, y se reserva en D1 antes de contactar al buscador. El tope compartido de 1600 y la reserva de 160 por búsqueda permiten como máximo 10 intentos web al día por proyecto. No actives recarga o pago automático. Una cita web indica su procedencia, no certifica su contenido.

### Diagnóstico de Turnstile en Preview

Abre los registros en vivo de Functions para el despliegue de Preview antes de reproducir la consulta. Cloudflare Pages no conserva ese registro después de cerrar la transmisión. Filtra por `chira-ai-preview` y por la «Referencia de la solicitud» que aparece cuando falla el servidor. Los eventos incluyen únicamente la referencia, etapa, resultado y códigos conocidos de Turnstile. Una falla del widget anterior al POST aparece como tal y carece de referencia del servidor.

Para una prueba de aceptación, abre la URL estable de Preview, usa tu invitación vigente, autoriza Workers AI, activa «Buscar en internet» y pregunta «¿Quién es el presidente del Perú? Cita una fuente oficial». El flujo exitoso registra `turnstile: accepted`, `web: sources` y `generation: accepted`. Verifica además que el texto respalde el nombre con una cita pertinente de Presidencia, porque la existencia de una cita por sí sola no confirma la respuesta. Al compartir un fallo basta la referencia y la línea filtrada, sin cabeceras, credenciales ni cuerpos de la petición.

[Registros de Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/debugging-and-logging/).

Si aparece un rechazo de invitación, el servidor se detuvo antes de Siteverify, Tavily y la reserva de cuota. Usa la invitación correspondiente a `CHIRA_AI_PILOT_KEY_NEXT`. Si perdiste el valor, guarda uno nuevo como secreto del mismo nombre en **Settings → Preview → Variables and secrets** y redespliega la rama de Preview. Guarda la invitación nueva en tu gestor de contraseñas y úsala en el campo «Código de acceso al piloto» dentro de Opciones.
