# Presupuesto y consumo

Cloudflare anuncia una asignación de 10 000 Neuronas diarias gratuitas por cuenta, reiniciada a medianoche UTC. La cuota del asistente empieza en 1 600 y rechaza configuraciones superiores a 5 000. Mantener el plan gratuito es una condición de operación. La reserva controla el módulo y no ve consumos de otros proyectos de la cuenta.

Cada llamada reserva en D1 el costo conservador calculado con bytes de entrada, margen de plantilla y salida máxima de 320 tokens. El `INSERT … SELECT WHERE` hace la comprobación y la reserva en una sola operación de SQLite. Registros previos fallidos también consumen la reserva. Se aplican dos llamadas simultáneas, una por sesión, un máximo diario de ocho por sesión y veinticuatro por clave de red. Si se interrumpe la solicitud y el proveedor sigue calculando, la concesión de concurrencia queda limitada a noventa segundos. No se reintenta automáticamente.

En agotamiento, falta de esquema o D1 no disponible, responde el motor documental. El costo local calculado es una estimación, no la factura del servicio. Cuando la respuesta contiene `usage`, se conservan los tokens que reporta el proveedor para comparar con el panel de Cloudflare.

[Neuronas y precios de Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [D1 y Atomicidad de consultas](https://developers.cloudflare.com/d1/worker-api/d1-database/).
