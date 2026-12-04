# Infraestructura cartográfica

Atlas y Connect cargan la copia local de Leaflet bajo demanda mediante cartografia.mjs. Comparten la geometría pública del INEI servida por el MEF, el cálculo del encuadre y la autorización de teselas. Atlas conserva búsqueda, capas, agrupación, navegación por teclado, GPS voluntario, modo de pantalla completa y lista accesible. El botón de centrado vuelve al ámbito provincial. El zoom mínimo de 2 permite explorar el mapa base fuera de Sullana. Los indicadores mantienen cobertura analítica de ocho distritos.

Connect comienza con el esquema SVG. El control de exploración abre el mapa local, permite seleccionar distritos y desplazar o ampliar. El enlace a Atlas abre los filtros y la exploración completa. El mapa interactivo recibe límites públicos. Las operaciones siguen las comprobaciones de membresía y territorio de las funciones existentes.

El consentimiento se muestra fuera del menú de capas. El proveedor recibe el área visible y la IP solo al permitir la base. Desconectar o retirar el consentimiento elimina las teselas. El Service Worker ignora orígenes externos. Lite abre la cartografía local a petición y mantiene disponibles las listas del paquete descargado. El estado del mapa base se anuncia por separado del estado de las capas analíticas.

[Fuente de límites](https://ws.mineco.gob.pe/server/rest/services/cartografia_base_limites/MapServer/3) · [Atribución OSM](https://www.openstreetmap.org/copyright) · [Política de teselas](https://operations.osmfoundation.org/policies/tiles/).
