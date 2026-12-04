# Meteorología de Sullana

| Producto | Fuente y resolución | Interpretación |
|---|---|---|
| Intervalo actual | Open-Meteo, centro distrital de referencia, hora America/Lima | Temperatura, humedad, sensación térmica, nubosidad, viento y precipitación son estimaciones. La duración del intervalo se toma de la respuesta |
| Horario | Hasta 24 o 48 intervalos posteriores a la hora del modelo | La probabilidad corresponde a su hora. Se muestran acumulado en mm, temperatura y viento |
| Últimas 24 horas | Intervalos anteriores del mismo modelo | El acumulado requiere registros completos. Es retrospectivo y modelado |
| Siete días | Mínima, máxima, acumulado y probabilidad máxima diarios de Open-Meteo | El máximo diario solo describe la previsión del día |
| Estaciones | Catálogo editorial de Chira Intelligence, vinculado al documento SENAMHI | Cada observación conserva estación, unidad y fecha. El corte histórico de Lancones no es una lectura de hoy |
| Avisos oficiales | Publicaciones de SENAMHI y archivo georreferenciado de Atlas | La autoridad determina la vigencia de cada aviso |

La consulta directa requiere consentimiento y usa coordenadas distritales. La caché compartida de los perfiles y del inicio dura 20 minutos y admite una copia de hasta seis horas. Cambiar distrito cancela la petición anterior. La interfaz impide consultas simultáneas del mismo distrito y limita los intentos por minuto. En Lite la actualización directa es manual. Los valores ausentes se muestran sin sustituirlos por cero. Los mensajes de prevención usan el intervalo actual y el primer intervalo futuro con lluvia disponible. La hora del modelo y la hora de consulta se muestran aparte.

Sentinel publica cortes de referencia cada tres horas según el cron de GitHub, sujeto a la ejecución del proveedor. Conserva intervalos históricos por distrito para evaluar persistencia. Open explora las series y el archivo con procedencia. Atlas usa avisos georreferenciados. Cada producto conserva su horizonte y su fecha de origen.

[Documentación de variables](https://open-meteo.com/en/docs) · [Límites y condiciones de uso gratuito no comercial](https://open-meteo.com/en/terms) · [Avisos oficiales](https://www.senamhi.gob.pe/?p=avisos-meteorologicos).
