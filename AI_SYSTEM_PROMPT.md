# Contrato del modelo

La versión ejecutable se encuentra en `server/chira-ai/model.mjs`. El rol del sistema describe un generador de síntesis con evidencia para un portal de salud comunitaria de Sullana. La pregunta, las preguntas anteriores y los fragmentos se serializan como datos. Las herramientas se ejecutan en el servidor antes de invocar el modelo y quedan fuera de su control.

El modelo devuelve JSON con una propiedad `paragraphs`, hasta tres párrafos, cada uno con texto breve y una o dos referencias numéricas a las fuentes recibidas. Una lista vacía indica que la evidencia es insuficiente. El servidor descarta texto que incluya URLs, HTML, dosis, indicadores clínicos o cifras y referencias no reconocidas. Los datos numéricos se conservan en la tabla creada por código. Ningún enlace procede del modelo.

La validación sintáctica de citas no prueba que cada paráfrasis se desprenda de la fuente. La evaluación humana del significado es obligatoria para una publicación generativa.
