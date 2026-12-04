# Privacidad de Chira AI

El navegador conserva hasta tres preguntas de contexto y los turnos visibles de una visita en memoria. No guarda la conversación en LocalStorage, IndexedDB ni Cache Storage. Nueva conversación limpia el contenido y permite conservar el distrito elegido para la visita. La entrada pasa por reglas que identifican formatos comunes de datos personales y consultas sensibles. La interfaz pide al usuario evitar identificarse y requiere autorización separada para enviar texto a Workers AI.

La función envía al modelo texto acotado, idioma y fuentes públicas. No añade cuenta, IP, clave de piloto, identificador de sesión ni ubicación precisa. Turnstile recibe su token y la IP técnica para la verificación server-side. Open-Meteo recibe las coordenadas públicas del distrito de referencia al activar la consulta meteorológica. El sitio no usa AI Gateway ni habilita registros de consultas.

D1 guarda el identificador técnico, claves HMAC rotadas por día para limitar sesión e IP, resultados, duración, referencias verificadas y el uso que reporte el proveedor. No guarda mensajes, respuestas, datos de salud ni IP en texto claro. La depuración de generaciones posteriores desvincula los días cerrados y elimina filas antiguas. Cuando la generación esté detenida, el operador debe aplicar la limpieza programada de la base.

Cloudflare declara cero retención de contenido para procesamiento normal sin almacenamiento activado por el cliente, y que no usa ese contenido para entrenamiento. El operador debe verificar las opciones del proyecto, del modelo y del plan antes de activar un piloto.

[Uso de datos en Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/) · [Turnstile y privacidad](https://www.cloudflare.com/turnstile-privacy-policy/).
