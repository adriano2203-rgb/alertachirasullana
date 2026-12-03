# Chira Open · 4.30.0

En **Territorio → Chira Open** puedes encontrar conjuntos públicos, filtrar por distrito o año, revisar su ficha, comparar en el laboratorio y preparar un informe. El catálogo identifica 18 entradas entre datos, referencias, fuentes programadas y recursos pendientes. El encabezado y el buscador global se comparten con Alerta Chira. El campo de Explorar trabaja solo sobre el catálogo.

- **Explorar** busca conjuntos por tema e institución y muestra publicaciones fechadas.
- **Catálogo** selecciona un conjunto, filtra, ordena, pagina y presenta metadatos junto a la tabla.
- **Laboratorio** presenta estadísticas descriptivas y compara mediante series, barras, histogramas, dispersión o mapa distrital. La tabla está disponible con todas las visualizaciones.
- **Desarrolladores** consulta el despliegue actual y descarga el contrato OpenAPI.
- **Transparencia** busca documentos públicos y muestra las reglas de trazabilidad.

En **Datos y descargas** puedes guardar el paquete Chira Open. Incluye dengue y leptospirosis de 2026, población, exposición a inundaciones, RENIPRESS, biblioteca y contrato. Otros archivos públicos se cargan al seleccionarlos. El corte reciente de Sentinel y la API dependen del servicio. La copia de archivo muestra su fecha de origen y también viene en el paquete Lite. Para obtener PDF, selecciona ese formato y guarda el informe desde el diálogo de impresión.

Las referencias de 21st.dev incluyeron [Data Table](https://dev.21st.dev/@shadcn/components/data-table) y [Tabs](https://mcp.21st.dev/@shadcn/components/tabs) de shadcn/ui, con licencia MIT. Se adaptaron el orden, la paginación, los filtros y la navegación con controles HTML nativos. El repositorio no incorpora su código React. Se consultaron Our World in Data para unidades y fuentes, World Bank Open Data y HDX para comparación y cobertura, Google Dataset Search para descubrimiento, Linear para densidad y Mintlify para separar contrato y consola. El MCP de 21st.dev no aparecía en el entorno.

Se usaron Impeccable, la skill de diseño móvil de Emil Kowalski, Supabase y Postgres Best Practices, además de Playwright, axe y GitHub Actions.

- [Catálogo](DATA_CATALOG.md) · [Diccionario](DATA_DICTIONARY.md) · [Fuentes](DATA_SOURCES.md)
- [Calidad](DATA_QUALITY.md) · [Licencias](OPEN_DATA_LICENSES.md) · [Privacidad](PRIVACY_DATA_REVIEW.md)
- [API](OPEN_API.md) · [Recuperación documental](RAG_DATA_PREPARATION.md)
- [Valor institucional y costos](OPEN_BUSINESS_VALUE.md) · [Pruebas](OPEN_TEST_RESULTS.md)
