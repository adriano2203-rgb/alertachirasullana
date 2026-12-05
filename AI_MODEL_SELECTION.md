# Selección provisional del modelo

El adaptador usa el binding `AI.run(model, options)`. El único candidato habilitado inicialmente es `@cf/google/gemma-4-26b-a4b-it`, con razonamiento desactivado para la síntesis breve y citada. Las tarifas publicadas son 9 091 Neuronas por millón de tokens de entrada y 27 273 por millón de salida. Con el límite de contexto actual, la reserva estimada de la aplicación llega a 116 Neuronas por solicitud; no es una medición del proveedor.

Se excluyen Llama 3.2 3B y Gemma 3 12B porque Cloudflare los retiró. La variante FP8 Fast de Llama 3.1 8B queda fuera hasta verificar el identificador exacto por el binding. No se presupone disponibilidad por aparecer en la tabla de precios.

La inferencia real sigue pendiente. En Preview, mantén el plan actual, verifica las citas y registra latencia, Neuronas, abstenciones y resultados de D1 conforme a [la guía del piloto](AI_SETUP.md). Si se habilita otro candidato verificado, compáralo con el mismo conjunto y las mismas fuentes antes de escoger uno.

[Gemma 4 en Workers AI](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Tarifas y cuota](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Retiro de mayo](https://developers.cloudflare.com/changelog/post/2026-05-08-planned-model-deprecations/) · [Retiro de noviembre](https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/).
