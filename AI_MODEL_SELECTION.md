# Selección provisional del modelo

El adaptador usa el binding `AI.run(model, options)`. El modelo provisional para el piloto es `@cf/meta/llama-3.1-8b-instruct-fp8-fast`. La fase sigue bloqueada hasta que un propietario configure los bindings. Los siguientes candidatos comparten el mismo contrato de prueba, sin proveedores externos.

| Candidato | Neuronas / 1 M de entrada y salida según Cloudflare | Hipótesis para comparar | Generación comprobada en esta entrega |
|---|---|---|---|
| Llama 3.1 8B Instruct FP8 Fast | 4 119 / 34 868 | Español e instrucciones con costo de entrada bajo | Pendiente |
| Llama 3.2 3B Instruct | 4 625 / 30 475 | Posible menor latencia y menor cumplimiento de formato | Pendiente |
| Gemma 3 12B IT | 31 371 / 50 560 | Alternativa multilingüe de mayor costo | Pendiente |

La preselección se basa en costo, formato admitido y disponibilidad de la referencia pública. No se atribuye una mejora comparativa sin ejecución real. En el piloto, evaluar el mismo conjunto y las mismas fuentes por candidato, primero seguridad y citas, después español, latencia, consumo y tasa de abstención. Seleccionar solo después de revisión y conservar resultados crudos de la evaluación sintética fuera de las conversaciones del público. El cambio de modelo requiere ajustar `CHIRA_AI_MODEL` a un identificador permitido y repetir la evaluación.

[Catálogo Workers AI](https://developers.cloudflare.com/workers-ai/models/) · [Tarifas y cuota](https://developers.cloudflare.com/workers-ai/platform/pricing/).
