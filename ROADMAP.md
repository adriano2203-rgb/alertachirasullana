# Hoja de ruta de Alerta Chira 5.0

**Corte de partida:** 29 de noviembre de 2026, hora de Lima.
**Base:** auditoría de 4.17.1 en GitHub y de 4.17.0 en el dominio público. [Evidencia y hallazgos](AUDIT.md)

## Meta de 5.0

Entregar una plataforma que permita encontrar atención, orientarse ante síntomas, prevenir y aportar observaciones territoriales con permisos y responsables verificables. La primera cobertura operativa es Sullana. La ampliación geográfica depende de comprobar la calidad de datos, la atención y la moderación en cada distrito.

Se conservan los ocho módulos, la evaluación educativa, el plan, las guías con audio e idiomas, el mapa, la privacidad y el portal escolar. Los cambios entran detrás de interfaces compatibles y por módulos, con restauración de datos y retroceso de versión probados.

## Orden de trabajo

Las duraciones son orientativas para una persona dedicada al desarrollo. Aprobaciones, revisión de salud y comprobaciones institucionales requieren coordinación propia.

| Fase | Ventana orientativa | Entrega | Criterio para seguir |
| --- | --- | --- | --- |
| 0. Recuperar operación | Primera semana | Publicación verificable, acceso administrativo con segundo factor y responsables identificados | La versión desplegada coincide con GitHub. Hay dos operadores autorizados y un procedimiento de recuperación probado. |
| 1. Proteger datos y cuentas | Semanas 2–4 | Persistencia local sin pérdidas, respaldos compatibles, permisos automatizados y ciclo de cuenta documentado | Las pruebas de concurrencia, recuperación, separación de roles y borrado pasan en staging. |
| 2. Consolidar salud y acceso | Semanas 4–6 | Contenido sanitario con revisión, directorio verificable, contraste y trabajo offline para funciones acordadas | Revisión sanitaria, pruebas de comprensión y uso móvil aprobadas para el piloto. |
| 3. Pilotar territorio | Semanas 6–9 | Observaciones moderadas, trazabilidad y cobertura delimitada | Dos identidades reproducen envío, moderación, publicación y retiro. El personal encargado puede sostener la operación. |
| 4. Salida 5.0 | Según evidencia | Versión estable, métricas, procedimientos de incidente y condiciones para expansión | Se cumplen los criterios de salida de este documento. |

## Fase 0 · Acceso administrativo, despliegue y privacidad

1. **Identificar el despliegue de producción.** Comparar revisión de GitHub, build de Cloudflare Pages y archivos que entrega el dominio. Publicar en la web un identificador de versión sin credenciales y comprobarlo automáticamente tras cada publicación. Revisar `dist`, caché y reglas de publicación en el procedimiento de recuperación. Cierra A-01 y parte de B-01.
2. **Completar MFA y recuperación.** Un operador autorizado agrega el autenticador desde su propio dispositivo. Se comprueban QR, clave manual, reingreso, pérdida de teléfono y retiro de un factor mediante el procedimiento autorizado. Una segunda cuenta operativa verificada reduce el punto único de fallo. Para los ejercicios se usan cuentas institucionales de prueba. Cierra A-01.
3. **Designar responsables.** Una persona u organización queda a cargo del tratamiento de datos, otra función atiende soporte operativo y un responsable editorial aprueba contenidos de salud. Publicar el canal, plazos y procedimientos de derechos antes de incorporar evidencias que identifiquen estudiantes. Cierra A-02.
4. **Definir una línea base del piloto.** Registrar qué distritos, entidades, fuentes y personas moderadoras llegan a la versión. Mantener el cierre de los envíos remotos de zonas y reportes hasta verificar sus controles. Cubre A-02, A-03 y M-07.

## Fase 1 · Datos fiables, cuentas recuperables y entrega reproducible

| Trabajo | Diseño propuesto | Aceptación |
| --- | --- | --- |
| Persistencia local | Encapsular cada dominio. Mantener preferencias simples en LocalStorage. Usar IndexedDB para colecciones y operaciones que requieran transacciones. Migrar con copia previa, esquema versionado y confirmación antes de retirar claves antiguas. | Dos pestañas conservan los dos reportes. Una interrupción de escritura deja datos recuperables. Un respaldo admite restauración fiel al volumen máximo de la versión. |
| Cuenta y privacidad | Definir recuperación y eliminación, vigencia de sesiones, manejo de cuenta institucional y registro de aceptaciones cuando aplique. Conservar titularidad por fila. Separar planes de prevención de notas clínicas por su finalidad. | Dos usuarios reales de prueba pueden recuperar, sincronizar y eliminar según el alcance acordado. Las solicitudes de derechos tienen flujo y responsable. |
| Supabase | Mantener RLS como control de autorización, restringir `SECURITY DEFINER` por propósito y revisar concesiones directas. Mantener cambios de esquema ordenados y pruebas con una base recién instalada. Verificar alta general y la versión desplegada de Edge Functions. | Matriz de ocho identidades o estados: anónimo, visitante autenticado, cuenta personal A y B, colegio A y B, administrador AAL1 y AAL2. Las operaciones permitidas y denegadas coinciden con la tabla de permisos. |
| Evidencias | Mantener el bucket privado. Añadir estado de recepción, revisión y publicación interna si el piloto permite documentos con riesgo. Definir límites medidos, trazabilidad y plazos de retiro. | Pruebas normales de formato, límite de bytes, concurrencia, aislamiento, descarga y eliminación. El estado de revisión aparece en la interfaz. |
| Build y dependencias | Automatizar compilación, pruebas, verificación del contenido de `dist`, inventario de dependencias y versión publicada. Mantener una configuración versionada y una nota de rollback. | Un cambio en GitHub genera un artefacto identificable. CI detecta cambios de artefacto, archivos internos copiados y selectores rotos. |

Hallazgos: A-04, M-01 a M-04, M-07, B-01, B-02 y B-04. [Auditoría](AUDIT.md#4-hallazgos-priorizados)

## Fase 2 · Salud, acceso y trabajo sin conexión

- **Recorrido de salud.** Mantener orientación, atención urgente y explicación de la evaluación a la vista. Un responsable sanitario revisa la lista de señales, el texto de resultados, los teléfonos, horarios y derivaciones. Registrar fuente, fecha de revisión, caducidad y una decisión de corrección para cada ficha. Probar comprensión con población de Sullana.
- **Fuentes.** Crear importación controlada para series oficiales. Cada corte conserva fecha, procedencia, versión y revisión editorial. Diferenciar un cero verificado, un dato faltante y un dato que todavía se procesa. Conservar los históricos visibles según su periodo.
- **Avisos y RSS.** Usar un flujo único de borrador, revisión, publicación, actualización y retiro. Servir feeds y listados a partir de avisos elegibles y mostrar siempre su vigencia. Medir tiempo de publicación y de propagación cuando se retire un aviso.
- **Accesibilidad.** Resolver contraste en vistas interiores, comprobar con teclado y lector de pantalla y evaluar tamaños táctiles y zoom. Revisar contenido de audio, transcripciones, traducciones y enlaces de Lengua de Señas Peruana con personas usuarias.
- **Offline y rendimiento.** Conservar la lectura prioritaria y el plan local tras preparar la caché. Separar el núcleo de los audios opcionales. Etiquetar contenido almacenado y mostrar la fecha de actualización. Medir tiempos, tamaño del núcleo y errores de actualización en red lenta.
- **Descubrimiento.** Dar URL estable a recursos sanitarios que vayan a indexarse. Añadir mapa del sitio, canónicas y metadatos sociales. Conservar enlaces anteriores mediante alias o redirecciones.

Hallazgos: A-03, M-05, M-06, M-08 y B-03. [Auditoría](AUDIT.md#4-hallazgos-priorizados)

## Fase 3 · Inteligencia territorial y moderación

1. **Modelo territorial.** Versionar distritos, códigos UBIGEO, límites y fuentes. Guardar observaciones con fecha, categoría, precisión y estado de revisión. Evaluar PostGIS para validación geográfica y agregación cuando el volumen lo justifique. El mapa publica una cuadrícula aproximada y separa observaciones de series oficiales.
2. **Cola de envío.** Asignar identificadores estables por registro. Una operación reintentada conserva un único resultado. El estado local distingue guardado, pendiente, recibido, observado y publicado. La aplicación recupera la cola tras cierre del navegador y valida conflictos con dos dispositivos.
3. **Operación humana.** Definir quién revisa, motivos de aprobación y retiro, cómo se recibe una solicitud de corrección y quién registra incidentes. Probar el retiro de un dato público. Antes de ampliar cobertura, medir volumen, plazo de revisión y porcentaje de observaciones que necesitan corrección.
4. **Piloto territorial.** Empezar con los distritos donde hay responsable y fuentes consistentes. Incorporar nuevas localidades cuando se confirme su geografía, atención, privacidad y capacidad de moderación. Mantener separados los resultados de simulación y los datos publicados.

## Arquitectura de destino

| Dominio | Responsabilidad | Frontera |
| --- | --- | --- |
| Interfaz y accesibilidad | UI móvil, navegación, avisos de estado y recursos de lectura | Módulos por función sobre las rutas existentes. Tokens y componentes visuales compartidos. |
| Salud editorial | Evaluación educativa, recursos, directorio, avisos y series con procedencia | Contenido versionado y estados editoriales. La localización ambiental y el diagnóstico pertenecen a flujos diferentes. |
| Identidad y permisos | Personas, colegios, revisores, administración y eventos de acceso | Supabase Auth, separación de roles, RLS y funciones específicas. Operaciones administrativas exigen AAL2. |
| Datos locales y sincronización | Preferencias, datos en la pestaña, respaldo, importación, reintentos y conflictos | Persistencia con esquema y alcance explícitos. Colas solo para operaciones que se puedan repetir sin duplicar. |
| Territorio y evidencia | Observaciones, moderación, geografías y archivos | Reglas de publicación, caducidad, cupos y espacios privados. Vistas públicas reducidas. |
| Operación | Builds, monitorización, soporte, copias y restauración | Artefacto identificable, staging, panel de incidentes y registro mínimo de eventos técnicos. |

## Criterios de salida

- **Publicación:** versión verificable entre repositorio y dominio. Rutas internas fuera de la distribución estática. Recuperación de versión y caché probadas.
- **Acceso:** administración con AAL2, respaldo operativo y revocación ensayada. Dos colegios y dos cuentas personales de prueba con aislamiento comprobado en staging.
- **Datos:** sin pérdida en la prueba de dos pestañas. Exportación e importación aceptan el volumen admitido y versiones previas acordadas. Restauración de Supabase ensayada con tiempo y alcance registrados.
- **Salud:** responsables y fuentes visibles, vigencia comprobada y comprensión validada. El plan de operación documenta correcciones y retiro. Las funciones educativas muestran su alcance dentro de la experiencia.
- **Accesibilidad:** axe sin incidencias graves en los recorridos definidos, con pruebas manuales de teclado, lector de pantalla, aumento de texto y movimiento reducido. Comprobar Android e iOS físicos.
- **Rendimiento:** medir con red lenta y datos de uso disponibles. Metas de referencia al percentil 75: LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1. Definir presupuesto de caché y transferencia del núcleo en el piloto.
- **Privacidad y soporte:** responsable público, camino de derechos, retención, controles de archivos escolares y pruebas de revocación. Registro de incidentes con canal de escalamiento y responsables.

## Decisiones que requieren responsables humanos

| Decisión | Quién la valida | Cuándo |
| --- | --- | --- |
| Responsable público, plazos y política para evidencias escolares | Titular del proyecto y asesoría de privacidad | Fase 0 |
| Alcance de la evaluación educativa y mantenimiento del directorio | Responsable sanitario y equipo editorial | Antes del piloto de Fase 2 |
| Recuperación de cuenta y métodos de contacto | Proyecto, seguridad y privacidad | Fase 1 |
| Distritos y disponibilidad de moderación | Coordinación local y responsable de datos territoriales | Antes de abrir el piloto |
