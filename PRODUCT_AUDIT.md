# Auditoría de consolidación

Inventario de referencia en b1165df. Se inspeccionaron los puntos de entrada HTML, componentes, conectores públicos, funciones Pages y workflows, el inventario de publicación y paquetes descargables, la documentación de cada módulo y las pruebas existentes. El frontend es multipágina estático con navegación por fragmentos en la portada. Supabase administra identidad, permisos y servicios optativos. El trabajo programado de GitHub genera datos fuera de la rama de aplicación.

| Gravedad | Problema y efecto | Esfuerzo / dependencia | Resolución |
|---|---|---|---|
| Alta | 503 sistemático de Sentinel aun con corte reciente | Bajo / ejecución real en Workers | Redirecciones manuales, lectura acotada y diagnóstico por etapa |
| Alta | Dos peticiones y representaciones meteorológicas podían mostrar condiciones diferentes | Medio / Open-Meteo y consentimiento | Inicio, clima, Intelligence y 360 comparten conector, tiempo de vida y normalización. Sentinel consume histórico programado con el mismo conector |
| Alta | Base cartográfica inaccesible tras menú de capas y zoom mínimo provincial | Medio / Leaflet y privacidad | Autorización visible, límites de navegación liberados y botón de regreso |
| Media | El SVG institucional solamente permitía elegir distrito | Medio / geometría pública | Exploración voluntaria por Leaflet. La asignación de incidencias sigue bajo permisos del servidor |
| Media | Una lista por ecosistema y autenticación permanente junto al plan | Medio / rutas y pruebas de teclado | Composiciones específicas y cuenta desplegable |
| Media | LCP móvil supera el objetivo | Medio / red y CPU | Portada con geometría reducida y CSS agrupado. Medición de campo pendiente |
| Media | Ausencia de canal privado para sugerencias | Medio / responsable y recepción autorizada | Formulario descargable sin transmisión ni persistencia |
| Baja | Ausencia de inventario local de skills en Markdown | Bajo / entorno | AGENTS.md y DESIGN.md disponibles. SKILLS_INVENTORY.md ausente en la base |

## Seguridad y límites

Consulta de metadatos en Supabase. Las once tablas del esquema público tenían RLS habilitado. El número no acredita cada combinación de rol, tabla y operación. El pipeline incorpora escenarios PostgreSQL de aislamiento y las pruebas de navegador usan cuentas controladas. El estado de permisos de un administrador real con MFA en producción requiere una sesión de ensayo autorizada. La política CSP, Turnstile y las restricciones de publicación de los pilotos permanecen en vigor.

Impeccable, los principios de Emil Kowalski, Security Audit, Supabase y Postgres Best Practices orientaron la revisión. Se consultaron el catálogo de skills del entorno y las herramientas disponibles, incluidos GitHub, Supabase y búsqueda web. Playwright, axe-core y Lighthouse se ejecutaron directamente. El MCP de 21st.dev no figuraba entre los conectores. La selección de patrones y licencias se documenta en DESIGN.md y UI_RESTRUCTURE.md.

## Asesores de Supabase en la consulta real

El asesor de seguridad registró nueve tablas con RLS y sin políticas de acceso directo, dos funciones SECURITY DEFINER ejecutables por el rol anónimo y once por el autenticado. Entre las dos anónimas, una devuelve zonas publicadas y la otra se usa en las políticas del bucket escolar. Antes de cambiar esos permisos hay que comprobar tanto las rutas de archivos privados como los otros buckets que comparten storage.objects. Un aviso de ejecutabilidad por sí solo no acredita una lectura indebida. Se detectó además que la protección frente a contraseñas filtradas no está habilitada. La verificación de esta configuración y de su disponibilidad en el plan actual queda pendiente.

El asesor de rendimiento marcó dos claves externas sin índice de cobertura, cinco evaluaciones repetidas de funciones de autenticación en políticas, un índice sin uso observado y una combinación de políticas permisivas. Requieren planes de consulta y carga representativa antes de modificar índices o reglas activas.

[Revisión de funciones con privilegios](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) · [Seguridad de contraseñas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) · [Evaluación de políticas](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan).
