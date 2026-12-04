# Resultados de pruebas

| Comprobación | Resultado y alcance |
|---|---|
| Banco de evaluación | 112 casos con criterios. Pasaron las 104 consultas automáticas del enrutador. Los contratos adicionales cubrieron cuotas, referencias fuera de rango, XSS, rechazo de diagnósticos, edición de datos, formato y acceso |
| Cuota | SQLite ejecutó las reservas atómicas con solicitudes concurrentes y conservó las reservas ante fallos. D1 remoto pendiente de configurar |
| Generación | Se simuló el contrato de AI.run para comprobar que la salida citada pasa por validación y que una respuesta inválida conserva el resultado documental. La simulación no acredita inferencia |
| Turnstile | Se probaron rechazo, autorización y cancelación de widget con respuestas controladas. El Siteverify real del piloto espera widget, hostname y secretos configurados |
| Vista previa real | Las rutas de estado y capacidades respondieron. El POST devolvió 503 documental sin bindings. Chromium consultó Open-Meteo con autorización y recibió HTTP 200 con pronóstico horario de Sullana. También mostró una serie del dataset público de Bellavista y sus fuentes |
| Navegación y accesibilidad | Playwright verificó 320, 390, 768, 1366 y 1920 px, navegación, referencias, tema oscuro, cancelación y modo sin conexión. Axe se ejecutó sobre los estados recorridos. El navegador móvil fue emulado |
| Paquete offline | Se descargó el paquete de Chira AI en el centro de descargas, se desconectó Chromium y se recuperaron fuentes del corpus local. El texto de consulta no se guardó |
| Lighthouse local | Una prueba móvil de la bienvenida en build estático dio 99 de rendimiento, 100 en accesibilidad, LCP de 1,72 s, CLS de 0,005 y transferencia total de ~168 KB. Es una medición de laboratorio |
| Regresión de publicación | El pipeline inicial detectó desbordamiento de la navegación a 320 y 1024 px. El acceso usa «Más» en pantallas estrechas y la barra contextual en las demás. La segunda comprobación de la interfaz original pasó 73 de 73 casos. La ejecución del PR incluye el build y las suites de seguridad y navegador |
| Pendientes | Inferencia de Workers AI, latencia y Neuronas del modelo, comparación de candidatos, pilotaje físico móvil y revisión sanitaria y de privacidad |

Las capturas que simulan el piloto, la respuesta del proveedor o el clima controlado llevan «fixture» en el nombre. Las de Pages muestran resultados reales del modo documental y de las fuentes. Las comprobaciones de navegador automáticas no certifican conformidad clínica ni el conjunto completo de WCAG.
