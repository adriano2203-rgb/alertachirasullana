# Herramientas de lectura

| Intención | Entrada validada | Servicio y límites |
|---|---|---|
| Clima y próximas horas | UBIGEO de ocho distritos y permiso meteorológico | Conector y validador de Chira Core/Open-Meteo. Horas en America/Lima. Se excluyen periodos atrasados, valores inválidos y probabilidades máximas diarias de la lectura actual |
| Estación y lluvia observada | Distrito y año opcional | Extracto de SENAMHI publicado en Chira Open. Las observaciones son fechadas |
| Avisos oficiales | Distrito, categoría y ventana de vigencia | Archivo editorial público de Chira Alerts y enlace a SENAMHI. La ausencia de un aviso en el corte no acredita ausencia de alertas |
| Perfil y cartografía | Distrito o consulta de navegación | Geometría local y enlaces directos a Chira 360 y Atlas. Radar enlaza al visor regional oficial |
| Establecimientos | Distrito opcional | Catálogo RENIPRESS de Chira Open. Tabla con nombre, distrito e IPRESS. Horarios y rutas se consultan en el directorio |
| Epidemiología y datos abiertos | Dataset permitido, años y hasta ocho distritos para comparación explícita | Filas con periodo original y supresión preservada. Cálculos en Open, incluida una mediana censal descriptiva |
| Fuentes y tutoría | Consulta breve y hasta tres turnos en memoria | Fragmentos relevantes y acceso al curso público de Academy. El piloto puede generar una síntesis citada |
| Navegación y estado | Intención reconocida | Enlaces fijos del sitio y sus limitaciones. Chira Report diferencia el borrador del envío habilitado |

El modelo no selecciona URLs, ni recupera sesiones, documentos privados o informes institucionales. El adaptador del servidor usa nombres de recursos permitidos y recibe contenido público. Los canales en tiempo real que todavía dependen de operaciones manuales permanecen vinculados desde sus páginas de origen.
