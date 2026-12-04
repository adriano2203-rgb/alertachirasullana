# Preparación para recuperación pública

core-publico.mjs expone una interfaz de lectura con cinco entradas fijas para clima programado, territorio, catálogo, cursos publicados y recuperación documental. Consume los identificadores, fuentes y validadores del sistema y rechaza recursos desconocidos. Utiliza credenciales omitidas. La interfaz carece de operaciones de escritura, acceso a informes privados o resolución arbitraria de URLs.

open-rag.mjs recupera fragmentos con su documento, versión, referencia y vigencia. La fecha y el distrito restringen resultados. La búsqueda puede devolver un conjunto vacío. Los documentos sin plazo de expiración conocido necesitan revisión editorial. El archivo meteorológico es un antecedente histórico. Los datos epidemiológicos suprimidos carecen de valor numérico público.

**Decisión de producto.** Se puede iniciar una evaluación interna de recuperación sobre las fuentes públicas. Antes de ofrecer un asistente ciudadano faltan un conjunto de preguntas peruanas revisadas por especialistas, métricas de citas correctas y abstención, revisión de documentos sin vigencia conocida y pruebas de comprensión y seguridad con participantes. La cobertura real de observaciones meteorológicas sigue siendo desigual. No hay evidencia para automatizar consejo clínico ni para prometer fiabilidad conversacional.

## Chira AI 4.32.0

La versión incorpora una modalidad documental y un adaptador de inferencia para un piloto. Continúan pendientes la inferencia real en el entorno propietario, la comparación de candidatos y las revisiones exigidas antes de la generación pública. [Arquitectura, pruebas y configuración](CHIRA_AI.md).
