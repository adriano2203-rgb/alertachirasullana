# Protocolo de sincronización

## Chira Report

1. El usuario elige **Guardar borrador**. IndexedDB registra un identificador aleatorio de 128 bits, distrito, categoría, descripción y fecha. El formulario pide describir un problema ambiental en un lugar público. Fotos, geolocalización, códigos de seguimiento y tokens quedan fuera de la base. Evita incluir nombres, domicilios y datos de salud en texto libre.
2. La reconexión habilita **Enviar con verificación** cuando el servidor confirma que acepta incidencias y el usuario sale del modo sin conexión. El usuario inicia cada intento. La comprobación de Turnstile se repite. Un bloqueo con vencimiento en IndexedDB evita que dos pestañas envíen a la vez.
3. Cada intento transmite el mismo identificador idempotente al servidor de Report. Antes de mostrar un acuse se requiere una respuesta con código válido. Si la solicitud falla, se mantiene pendiente y el usuario puede reintentar. Si el servicio ya procesó el intento, su control de idempotencia restaura el acuse.
4. **Quitar borrador** cancela el pendiente en el dispositivo tras confirmación. Un intento ya en curso debe resolverse primero. Los detalles del borrador no se escriben en Cache Storage, en la URL ni en el historial de navegación.

La sincronización de borradores es manual y funciona sin Background Sync. La configuración de Supabase y Turnstile del piloto sigue siendo necesaria. La prueba automatizada usa un servidor interceptado para confirmar estados, fallos y reutilización del identificador.

## Academy y servicios institucionales

Academy conserva el progreso educativo sin iniciar sesión. Si el usuario habilita la sincronización desde una sesión personal y el piloto está configurado, las marcas de lección y evaluación se combinan con el progreso de esa cuenta mediante el RPC existente. La reconexión puede reintentar pendientes durante esa sesión. Salir de la cuenta detiene el flujo. Connect no pone operaciones institucionales en cola. Las consulta con autorización vigente y limpia contenido privilegiado al detectar la pérdida de red.

Para las descargas públicas, el worker procesa cambios en serie y notifica a las pestañas activas. Un paquete pendiente no se usa hasta confirmar su inventario completo. Si una descarga falla puede iniciarse de nuevo.
