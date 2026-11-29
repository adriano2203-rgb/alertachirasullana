# Resultados de pruebas — Alerta Chira 4.1

Fecha: 21 de noviembre de 2026.

- **71/71 comprobaciones de HTML/JS/interfaz y persistencia simulada aprobadas.** Incluyen 6 anchuras × 8 módulos, calculadora comparativa, alarmas, consentimiento, escape HTML, guardado, reinicio simulado, importación con ID remoto, borrado condicionado y fallos forzados de localStorage.
- **9/9 comprobaciones con backend simulado aprobadas.** Incluyen no envío sin permiso, cola pendiente, solicitud manual de autenticación, envío idempotente simulado, borrado remoto fallido/con éxito y cierre de sesión.
- Sintaxis JavaScript (`node --check`), manifiesto JSON, Netlify TOML y unicidad de IDs: correctas.
- **Limitación clave:** debido a las restricciones de Chromium de este entorno, las pruebas usaron HTML inyectado en `about:blank` y almacenamiento `localStorage` simulado. NO se ha comprobado Netlify HTTPS, datos persistidos en un navegador real de producción ni Supabase auténtico.
- **No se han ejecutado pruebas RLS en PostgreSQL** ni pruebas A→B entre dos sesiones reales. Existe el script `tests/remote_staging.mjs` para un proyecto de staging con JWT de dos cuentas, además de `supabase/03-verificacion-permisos.sql`.
- **No validado clínicamente**: el sistema solo calcula índices educativos y no detecta enfermedades.

## Dictamen

**Se puede probar y publicar la versión educativa con comunidad desactivada**, sujeto a comprobación de Netlify y revisión del contenido y de la privacidad visibles. **No se aprueba el lanzamiento comunitario** hasta completar los pasos obligatorios de `LANZAMIENTO.md` y repetir una auditoría con backend real.
