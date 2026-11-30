# Auditoría técnica de Alerta Chira Sullana

Este documento resume el corte histórico de 4.17. La versión íntegra de la auditoría operativa queda en el espacio de trabajo.

**Corte:** 29 de noviembre de 2026, hora de Lima.
**Repositorio:** `main` en `7dcea19c288062cea700386132374d90fb216fa9`, versión 4.17.1.
**Sitio:** el dominio público devolvió Inicio 4.17.0 y el portal referenciaba `colegios.js?v=4.16.0` durante el corte. [Alerta Chira](https://alertachirasullana.netlify.app/)

## Resumen

Alerta Chira combina una web educativa, un plan semanal de prevención, avisos con fuentes y un portal de colegios. Las herramientas locales, la navegación y la lectura sin conexión después de cargar la web tienen pruebas reproducibles. Supabase sirve avisos vigentes y protege el padrón, los planes y el depósito de evidencias. La administración publicada exige un segundo factor y el único administrador registrado carecía de factor confirmado en el corte.

Las prioridades para 5.0 son verificar la publicación de cada versión, recuperar el acceso administrativo, resolver la gestión de datos personales y corregir la pérdida de cambios locales. La expansión territorial y cualquier uso clínico requieren sus propias validaciones. [Hoja de ruta](ROADMAP.md)

## 1. Alcance y método

- Inventario de los **161 archivos versionados** del corte. La revisión cubrió los componentes propios, configuración, SQL, funciones Edge, generadores, documentación y pruebas. Los binarios, fuentes y código distribuido de terceros se evaluaron por inventario, uso, tamaño, versión y procedencia.
- Compilación de un archivo limpio de Git y pruebas en localhost sobre la carpeta `dist`. Chromium 156, Playwright, Python 3.12, Node 24 y axe-core 4.14.1. Se revisaron también los HTML, referencias locales, feeds XML y la composición de la distribución.
- Verificación de producción mediante peticiones públicas de lectura, catálogo y permisos de Supabase, avisos de seguridad y rendimiento del proveedor y registros agregados. Las pruebas de escritura de la auditoría usaron datos y servicios simulados o almacenamiento local de prueba.
- Las evidencias de código, de navegador, de PostgreSQL local y de producción se marcan en la matriz. «Simulado» acredita el comportamiento del cliente frente a una respuesta controlada. «Pendiente» indica una comprobación que falta en el entorno indicado.

## 2. Arquitectura observada

```mermaid
flowchart LR
  G[GitHub main] --> N[Netlify build y dist]
  N --> B[Navegador]
  B --> L[LocalStorage y sessionStorage]
  B --> W[Service worker y Cache Storage]
  B --> A[Supabase Auth con Turnstile]
  B --> R[PostgREST y RPC protegidas con RLS]
  B --> E[Edge Functions]
  E --> A
  E --> P[PostgreSQL]
  E --> S[Storage privado de colegios]
  R --> P
  B --> M[Open-Meteo y teselas de OpenStreetMap con permiso]
  B --> D[Recursos y series de salud versionados]
```

| Capa | Componentes y límites |
| --- | --- |
| Interfaz | HTML, CSS y JavaScript sin framework. `index.html` cambia ocho módulos por fragmento. Salud, Salud fácil, Guía del barrio, Mi plan y colegios tienen documentos separados. Leaflet dibuja el mapa. El enlace a Google Maps abre la navegación externa. |
| Publicación | Netlify ejecuta `npm run build`. `scripts/publicar.mjs` copia una lista explícita a `dist`. La distribución tuvo 100 archivos. Los SQL, pruebas y código Edge permanecen fuera del alojamiento estático inspeccionado. |
| Identidad | Cuenta personal con nombre de usuario, dirección interna y sesión en la pestaña. Colegio con correo confirmado y sesión en memoria. Administración con padrón y AAL2 para las operaciones privadas. El registro usa una prueba de trabajo firmada por el servidor. Turnstile interviene en el inicio de sesión. |
| Servicios | PostgreSQL y RLS aíslan el plan por propietario. Los avisos vigentes tienen lectura pública. Storage mantiene un bucket privado. El servidor valida solicitudes de carga y reserva cupo del colegio. Supabase listó como activas `cuenta-personal` v2 y `colegio-evidencia` v1. Esta última verifica la sesión contra Supabase Auth en su código. Los envíos comunitarios tienen controles distintos para reportes y zonas. |
| Datos y contenidos | Los avisos moderados se leen en Supabase. Directorio, series históricas, material educativo y RSS se preparan como archivos estáticos. El pronóstico llega a través de Open-Meteo. |

Fuentes de arquitectura: [publicar.mjs](scripts/publicar.mjs), [Configuración del alojamiento en la revisión auditada](https://github.com/adriano2203-rgb/alertachirasullana/blob/7dcea19/netlify.toml), [app.js](app.js#L208), [cuenta-sesion.js](cuenta-sesion.js), [portal SQL](supabase/04-portal-colegios.sql), [MFA](supabase/09-colegios-mfa.sql), [cargas](supabase/11-evidencias-verificadas.sql).

## 3. Estado funcional

| Función | Estado y evidencia | Límite |
| --- | --- | --- |
| Inicio y ocho módulos | Publicados y navegables. Playwright recorrió todas las rutas en la compilación 4.17.1. | Pruebas en tamaños emulados. |
| Evaluación y seguimiento | Operativos en navegador. Se comprobaron la salida de alarma, el registro, el calendario, el respaldo y la restauración con datos de prueba. | La salida porcentual es educativa. Falta validación clínica y de comprensión. |
| Salud fácil y Guía del barrio | Documentos con audios, lectura adaptable y enlaces presentes. Salud fácil pasó en los tres idiomas. La guía pasó en una copia de prueba tras adaptar el selector que usaba el texto anterior al rediseño. | La verificación de números, horarios, traducciones y prestación efectiva depende de las entidades y usuarios. |
| Mapa, búsqueda y clima | Leaflet, búsqueda, escenarios de geolocalización y cambio de distrito pasan con datos de prueba. El endpoint público de Open-Meteo devolvió una lectura para Sullana. | Precisión de campo y proveedor de teselas bajo carga pendientes. |
| Reportes ambientales | Guardado local comprobado. El módulo remoto existe en el código y está apagado, con la tabla de reportes ausente del proyecto consultado. | Envío, moderación y restitución de identidad pendientes para publicarlo. |
| Zonas de dengue y leptospirosis | Prueba simulada de propuesta y moderación aprobada. El RPC público devuelve una lista vacía. La interfaz de envío está desactivada y falta permiso de ejecución de envío para roles del navegador en producción. | Piloto remoto cerrado. Las zonas son observaciones ambientales moderables. |
| Avisos sanitarios | La API pública devolvió dos avisos vigentes para Sullana y Bellavista. Se probaron borrador, publicación y retiro con API simulada. | Falta ejercicio de publicación y retiro con administrador real, y revisión editorial para ampliar distritos. |
| Cuenta y plan personal | Plan de invitado y calendario comprobados. Antes del corte se completó un alta sintética en producción. La sincronización, separación de dos identidades y borrado del plan pasaron con API simulada. | Turnstile bloqueó el intento automatizado de iniciar sesión en producción. La sincronización real con dos cuentas sigue pendiente. |
| Portal de colegios | La ruta pública carga. El bucket es privado y hay evidencia almacenada. Acceso, carga, descarga, aislamiento y flujo MFA 4.17.1 pasan con API simulada. | Falta verificar con dos colegios reales de prueba y un administrador con segundo factor confirmado. |

Referencias: [configuración de funciones](cloud-config.js), [guía sanitaria](SALUD.md), [zonas](ZONAS.md), [pruebas de gestión](tests/test_colegios.py), [pruebas del plan](tests/test_mi_plan.py).

## 4. Hallazgos priorizados

**Severidad.** Crítico describe pérdida inmediata y amplia del control de datos o riesgo directo grave observado. Alto indica bloqueo de operación, pérdida reproducible de datos o riesgo grave antes de ampliar el servicio. Medio documenta degradación material o exposición condicionada. Bajo recoge mantenibilidad y descubrimiento. En el alcance revisado **no se confirmó un hallazgo crítico**.

### Altos

| ID | Hallazgo y evidencia | Corrección y criterio de cierre |
| --- | --- | --- |
| A-01 | **Desfase de publicación y acceso administrativo.** GitHub tenía 4.17.1 y la web pública devolvía 4.17.0, incluido el portal anterior a la corrección. La comprobación del acceso administrativo mostró que el flujo de segundo factor requería verificación operativa. El código corregido retomó el factor pendiente en Playwright. El registro de GitHub para ese commit carecía de checks y estados de despliegue. [Cambios](CHANGELOG.md) · [Servidor](supabase/09-colegios-mfa.sql) · [Cliente](colegios.js#L172) | Verificar qué revisión publicó Netlify y exponer su commit. Probar QR, clave manual, reingreso y recuperación con las cuentas operativas de prueba. Dos operadores autorizados deben poder entrar con AAL2 y registrarse en una prueba de retiro de acceso. |
| A-02 | **Responsable y procedimiento de privacidad indefinidos.** El sitio publicado aún muestra como pendientes responsable, domicilio y canal. El aviso de colegios tampoco fija conservación ni proceso de eliminación, mientras existe almacenamiento institucional. El flujo del plan borra el avance y deja el registro de cuenta. La aceptación identifica una acción de la interfaz y carece de registro versionado. [Aviso público](https://alertachirasullana.netlify.app/privacidad.html#responsable) · [Privacidad](PRIVACIDAD.md) · [Cuenta](mi-cuenta.js#L242) | Designar responsable, canal y plazos por dato. Establecer procedimientos verificables de acceso, corrección y supresión. Aprobar qué evidencias pueden contener datos de estudiantes antes de ampliar el portal. |
| A-03 | **El puntaje y el contenido sanitario necesitan gobierno editorial para 5.0.** La calculadora asigna pesos educativos y muestra porcentajes. El texto explica su alcance y la alarma se presenta antes del resultado. Las cifras históricas provienen de cortes concretos y los cambios de contenidos estáticos requieren intervención manual. Un despliegue mayor presenta riesgo si se interpreta un porcentaje como diagnóstico o un corte viejo como situación actual. [Evaluación](app.js#L282) · [Fuentes y cortes](SALUD.md#vista-completa) | Aprobar el uso educativo con profesionales de salud, probar comprensión de resultados y fijar responsables y caducidad para directorio y cifras. Documentar el circuito de publicación y retiro urgente de contenido. |
| A-04 | **Cambios locales que se sobrescriben entre pestañas.** El cliente carga listas en memoria y escribe su copia completa. La verificación con dos pestañas locales guardó una observación distinta en cada una y solo la última quedó al abrir una tercera. El control de escritura compara el valor recién guardado y carece de transacción entre pestañas. [Almacenamiento](app.js#L60) · [Registro de reportes](app.js#L638) | Encapsular persistencia y operar por registro con transacciones o control de versión. Repetir la prueba en dos pestañas y simular fallos al escribir. Ambos registros deben conservarse o aparecer un conflicto explícito y recuperable. |

### Medios

| ID | Hallazgo y evidencia | Corrección y criterio de cierre |
| --- | --- | --- |
| M-01 | **Cuenta sin recuperación.** El identificador usa un dominio interno. El flujo actual pide conservar la contraseña y solo permite borrar avance. [Guía del plan](SALUD.md#mi-plan-de-salud) · [Registro](supabase/functions/cuenta-personal/index.ts#L3) | Diseñar recuperación mediante canal verificado voluntario o credenciales de recuperación. Probar pérdida de contraseña, revocación de sesiones y recuperación sin revelar si existe un usuario. |
| M-02 | **Configuración de altas de Supabase pendiente de revisión.** La auditoría contrastó el alta general del proveedor con el flujo de registro de Alerta Chira. La función de registro de Alerta Chira aplica su reto y sus cuotas, y RLS requiere la marca de cuenta personal. Esta evidencia describe una vía de registro que conviene revisar. El flujo directo de alta y las configuraciones de Turnstile quedan pendientes. El asesor también señaló protección contra contraseñas filtradas desactivada. [Reglas del plan](supabase/08-registro-personal.sql#L45) · [Seguridad de contraseñas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) | Verificar necesidad de cada proveedor y qué altas deben estar abiertas. Validar CAPTCHA, cuotas y altas autorizadas en staging. Documentar protección de contraseñas disponible en el plan contratado. |
| M-03 | **Validación de evidencias limitada al formato.** Hay validación en servidor, cuota acumulada y bloqueo de escritura directa. La revisión estructural cubre los tipos admitidos. Falta una etapa de análisis y aprobación antes de entregar el archivo. La función carga el contenido en memoria, con límite de 50 MiB por archivo. [Función](supabase/functions/colegio-evidencia/index.ts) · [Validación](supabase/functions/colegio-evidencia/contenido.ts) | Decidir cuándo hace falta cuarentena y análisis. Probar con archivos sintéticos válidos, tamaños límite y concurrencia. Mantener privada la ruta de descarga y aplicar un plazo de conservación. |
| M-04 | **Copias y recuperación local con límites distintos.** El formulario agrega actividades sin un tope de 300. Con 300 actividades sintéticas, el formulario guardó una más. La aplicación exportó 301 y rechazó su propio archivo al restaurarlo. Tras recargar, la exportación mostró 300. El reporte local limita su colección a 500, retirando los anteriores al superar el límite. [Guardar y restaurar](app.js#L965) · [Tope de reportes](app.js#L638) | Alinear los límites, avisar antes de archivar y versionar la copia. Probar ida y vuelta con el volumen máximo admitido y con anteriores versiones. |
| M-05 | **Caché amplia y entrega offline parcial.** El service worker descarga el catálogo completo al instalarse y añade respuestas GET de mismo origen sin cuotas por tipo. El paquete ocupa 3,18 MB y el audio aporta 1,66 MB. No hay IndexedDB, cola persistente con garantías ni sincronización en segundo plano. El plan autenticado necesita conexión. El service worker omite solicitudes con autorización, recursos de otros orígenes y la configuración cloud. [Service worker](sw.js) · [Plan](mi-plan.js#L59) | Separar núcleo, audios opcionales y recursos con vigencia. Definir límites y esquema de actualización. Adaptar solo las operaciones que necesiten trabajo offline tras decidir cómo se resuelven conflictos. |
| M-06 | **Contraste insuficiente fuera de la portada.** axe-core detectó `color-contrast` en los siete módulos interiores de Inicio a 390 px, con 70 nodos en total. En los estados auditados hubo 68 combinaciones de página y ancho sin desbordamiento horizontal superior a 1 px. [Estilos compartidos](styles.css) | Corregir por componente y estado. Repetir axe y revisar controles, contraste, lector de pantalla, zoom y orden de foco en dispositivos reales. |
| M-07 | **Permisos y desempeño con puntos pendientes.** Supabase informa funciones `SECURITY DEFINER` ejecutables, políticas que reevalúan Auth, políticas permisivas múltiples y claves foráneas sin índice. Parte de las RPC lee proyecciones públicas o incorpora controles internos. Las alertas automáticas no acreditan una fuga. [Asesor de RLS](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan) · [Asesor de funciones](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) | Documentar una matriz de roles y probarla con las identidades reales de staging. Revisar cada concesión y medir planes de consulta con volumen representativo antes de cambiar índices. |
| M-08 | **Difusión con circuitos distintos.** RSS se genera a partir de `salud-datos.js` y la publicación moderada cambia Supabase. El feed estático por sí solo no incorpora esos cambios. La preferencia local de avisos guarda el distrito y el enlace RSS. [Generador RSS](scripts/generar-avisos.mjs) · [Avisos del servidor](avisos-salud.js) | Dar a cada aviso un identificador y una fuente y decidir qué versión alimenta cada canal. Probar publicación, caducidad y retiro de extremo a extremo. |

### Bajos

| ID | Hallazgo y evidencia | Corrección y criterio de cierre |
| --- | --- | --- |
| B-01 | **Configuración y documentación duplicadas.** `netlify.toml` y `_headers` repiten cabeceras. El manifiesto del service worker y el script de publicación tienen catálogos separados. `LEEME.md` aún indica subir la raíz, aunque el build seguro publica `dist`. Tres JSON de pruebas versionados son resultados históricos. No se encontraron archivos idénticos byte a byte en `dist`. [Guía actual](LEEME.md#instalación-en-netlify) · [Cabeceras](_headers) · [Build](scripts/publicar.mjs) | Derivar los catálogos desde una sola entrada de build, separar los resultados de las pruebas automatizadas y corregir el runbook de publicación manual. Conservar documentación histórica de forma explícita. |
| B-02 | **Acoplamiento y deuda de pruebas.** `app.js` reúne 1.125 líneas de navegación, datos, salud, mapas y clima. Hay lógica y selectores que dependen de un mismo documento y estilos en varias capas. La prueba de Barrio aún busca el texto anterior al rediseño. El repo carece de un flujo versionado en `.github/workflows`. [Cliente](app.js) · [Prueba de Barrio](tests/test_barrio.py#L23) | Extraer por dominio de forma incremental y mantener entradas públicas. Incorporar pruebas con nombres accesibles estables, comparación de versiones y salida reproducible del CI. |
| B-03 | **SEO y publicación de enlaces.** La portada tiene título, descripción y Open Graph básico. Las guías traducidas declaran `hreflang`. En producción `/robots.txt` y `/sitemap.xml` devolvieron 404. Las ocho vistas por fragmento comparten el documento y no tienen URL editorial independiente. [Inicio](index.html#L7) · [Guía en inglés](salud-facil-en.html#L7) | Definir qué páginas públicas se indexarán, generar mapa del sitio, URLs canónicas y etiquetas sociales por idioma. Mantener privadas o fuera del índice las rutas sensibles según su finalidad. |
| B-04 | **Dependencias copiadas requieren inventario central.** El árbol fija versiones de Leaflet, Supabase, GSAP, Lenis y ALTCHA mediante archivos distribuidos. Las cinco versiones coinciden con el canal estable consultado en npm. OSV devolvió cero avisos para esas versiones y para la versión transitiva de Auth consultada. La mayoría cuenta con una nota de procedencia y no existe un manifiesto unificado del software entregado. [Supabase](vendor/supabase/PROCEDENCIA.md) · [GSAP](vendor/gsap/PROCEDENCIA.md) · [Lenis](vendor/lenis/PROCEDENCIA.md) · [ALTCHA](vendor/altcha/PROCEDENCIA.md) | Crear inventario de versiones, licencias, hash y origen, y automatizar avisos. Separar la versión de desarrollo y la que realmente sirve Netlify. |

## 5. Evidencia transversal

### Permisos y exposición

Las 11 tablas públicas observadas tenían RLS habilitado. Los roles anónimo y autenticado carecían de lectura directa sobre padrón de colegios y cuotas. El bucket escolar era privado. Los RPC de reserva de evidencia y registro estaban restringidos al servidor. Los avisos y la proyección de zonas tenían lectura pública intencional. La consulta de detección de secretos en el árbol actual identificó un JWT de rol `anon` en la configuración pública. Los secretos de servicio de Edge se leen del entorno. Esta revisión de patrones deja pendiente un inventario de credenciales y escaneo del historial.

Netlify devolvió 404 en las rutas comprobadas de SQL y pruebas. Se observaron HSTS, CSP, protección de marcos, `nosniff`, política de permisos y política de referencia. El repositorio de GitHub es público. Los resultados de auditoría quedan en el espacio de trabajo. [Configuración archivada](https://github.com/adriano2203-rgb/alertachirasullana/blob/7dcea19/netlify.toml) · [Configuración pública](cloud-config.js)

### Persistencia y sin conexión

| Dato | Ubicación actual | Comprobación |
| --- | --- | --- |
| Preferencias, distrito, reportes locales, actividades, plan de invitado | LocalStorage | Escrituras, reinicio simulado, borrado, exportación, importación y límites con datos sintéticos. La prueba en dos pestañas encontró una sobrescritura. |
| Notas, temperatura y control | SessionStorage por defecto. LocalStorage por elección explícita. | Pruebas de modo temporal y respaldo. En un perfil compartido, quien habilite el historial persistente puede volver a verlo. |
| Cuenta personal y plan | Sesión en SessionStorage y filas de tareas en Postgres | La API simulada comprobó lectura y escritura por identidad. La reproducción real multidispositivo está pendiente. |
| Identidad escolar y evidencias | Sesión en memoria. Evidencias en bucket privado | Aislamiento y flujos de archivo simulados. La carga autenticada real sigue pendiente. |
| Documentos, fuentes y audios | Cache Storage versionado | Con 79 entradas en el navegador de prueba, Inicio, Salud fácil y plan de invitado abrieron offline. Sin primera visita en línea, el acceso inicial no abrió. |
| Meteorología y cartografía | Petición con permiso. Capa de teselas externa. Clima reciente por distrito guardado localmente. | Verificada la revocación de permisos, el pronóstico de prueba y la degradación de mapa y clima. |

### Rendimiento, compatibilidad y SEO

En tres aperturas nuevas de producción a 390 px, en Chromium y sin limitación de red aplicada, el LCP observado fue **492–1.400 ms** con mediana de **1.256 ms**. Hubo 26 solicitudes propias por corrida y alrededor de 300 kB transferidos según Resource Timing. Esas cifras son del laboratorio de esta sesión. La instalación posterior del service worker y la carga de audios tienen presupuesto separado. Quedan pendientes INP, CLS, datos de campo, pruebas con red lenta y verificación física de iOS y Android.

Se revisaron 213 referencias de recursos locales en HTML sin rutas físicas faltantes y se analizaron los nueve RSS como XML. El análisis automático de accesibilidad corresponde al estado por defecto de las vistas. La presencia de configuraciones de contraste, audio y fuentes en tres idiomas ayuda al acceso y requiere validación con personas usuarias.

## 6. Resultados de pruebas y límites

| Evidencia | Resultado |
| --- | --- |
| `npm run test:syntax` y `npm run build` | Completados en una copia limpia de Git. |
| Pruebas Python del repo | 11 de 12 suites pasaron sin cambios. La de Barrio agotó el tiempo al buscar un texto anterior. El reintento en una copia aislada cambió solo ese selector y verificó guías, impresión, filtros, mapa, agenda, CSV/ICS y audio offline. |
| `test_local.py`, `test_ui_emil.py`, `test_cloud_mock.py` | 72/72, 70/70 y 9/9 respectivamente. Los dos primeros modelan el navegador y datos locales. El tercero simula el servicio comunitario. |
| Navegación y accesibilidad | 68 combinaciones de vista/ancho. axe evaluó a 390 y 1440 px. Las violaciones confirmadas se registran en M-06. |
| Base de datos | Catálogo, RLS, funciones y advisories verificados mediante lecturas de producción. Pasó la comprobación en PostgreSQL local (PGlite) de AAL1/AAL2, carga directa denegada, cupo por colegio, prueba de un uso y cuotas de registro. |
| Producción | Verificados el artefacto servido, cabeceras, dos avisos vigentes, lista pública de zonas vacía y respuesta del proveedor meteorológico. La prueba automatizada de ingreso quedó detenida en Turnstile. La causa del desfase requiere consultar el historial de despliegues en Netlify. La versión servida se comprobó mediante solicitudes públicas. |

**Pendientes de validación:** publicación y retiro con credenciales institucionales de prueba, restablecimiento de MFA y recuperación administrativa, aislamiento real entre dos colegios, sincronización entre dos cuentas personales y dispositivos, respaldo y restauración de Supabase, revisión legal y clínica, y pruebas en hardware. El tamaño reducido de la base y la ausencia de una prueba de carga limitan las conclusiones sobre escalabilidad. Dos enlaces oficiales de orientación respondieron HTTP 200. El acceso automatizado al origen enlazado del directorio devolvió 418, por lo que su contenido queda pendiente de comprobar. Un HTTP 200 tampoco confirma disponibilidad real de un servicio de salud.

La auditoría conserva el código de la aplicación. Los escenarios de prueba se ejecutaron en una copia aislada y las consultas de producción fueron de lectura.
