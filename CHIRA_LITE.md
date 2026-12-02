# Chira Lite · 4.29.0

Desde **Más → Chira Lite** o el menú de cuenta, elige Estándar, Lite o Sin conexión. La preferencia se guarda en este navegador. `?modo=lite` permite abrir una vista ligera directa, como Atlas en listas. El modo sin conexión se puede elegir aun con red disponible para consultar copias guardadas. La pérdida de red también se detecta al fallar una solicitud.

El centro muestra cuándo se preparó cada edición, su tamaño estimado y cuánto suman los archivos únicos guardados. Permite guardar, cancelar, actualizar, consultar o quitar cada descarga. Incluye las guías, los números de emergencia, el directorio, educación, los ocho perfiles, Atlas en listas, Intelligence, Sentinel, el archivo público de Alerts, el panorama de Connect y el formulario de borradores de Report. Los módulos que muestran resultados de una fuente conservan su fecha de origen por separado de la fecha del paquete.

Estándar conserva el mapa y el arte de la portada. Lite omite las tipografías web y las imágenes decorativas identificadas, aplaza Leaflet hasta que se solicita el mapa y usa tablas y listas cuando es posible. El color activo, la tipografía del sistema, tamaños táctiles, foco visible y preferencias de movimiento reducido forman parte de la misma interfaz.

## Referencias y herramientas

Se utilizó Impeccable para revisar carga y jerarquía visual, la skill `mobile-native` para interacción táctil y `emil-design-eng` para la claridad de estados y transiciones. Playwright, axe, Lighthouse y la guía del entorno Cloud se usaron para validar y medir. Del catálogo 21st.dev se consultaron [Tabbar V2](https://dev.21st.dev/@f0rextasy/components/tabbar-v2) y [Progress](https://docs.21st.dev/@shadcn/components/progress), publicados bajo MIT. Inspiraron la navegación compacta y el progreso. El centro utiliza HTML nativo y CSS del proyecto. También se consultaron las referencias de [Vercel](https://vercel.com/changelog/dashboard-navigation-redesign-rollout) y [Apple Health](https://www.apple.com/health/).

Cloudflare Pages publica `dist` mediante `npm run build`. El modo Lite y las descargas públicas funcionan sin iniciar sesión ni agregar servicios de pago. Los pilotos siguen sujetos a su configuración existente.

- [Arquitectura offline](OFFLINE_ARCHITECTURE.md)
- [Estrategia de caché](CACHE_STRATEGY.md)
- [Protocolo de sincronización](SYNC_PROTOCOL.md)
- [Rendimiento](PERFORMANCE_REPORT.md)
- [Resultados de pruebas](LITE_TEST_RESULTS.md)
