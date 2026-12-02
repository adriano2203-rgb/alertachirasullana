# Estrategia de caché

| Recurso | Estrategia |
| --- | --- |
| Base de 44 archivos | Instalación selectiva desde rutas públicas. Una instalación completa precede a la limpieza del caché de versiones anteriores |
| JS, CSS, fuentes e imágenes estáticas permitidas | Cache First en el almacén de la versión. La huella del artefacto separa revisiones |
| Navegación pública y cortes empacados | Network First con reserva local. El modo manual sin conexión consulta solo el almacén local de rutas gestionadas |
| Paquetes | Almacén estable con archivos identificados por SHA-256 truncado a 128 bits y registro de edición. Se guarda el registro al final, tras verificar cada longitud y huella. Los archivos compartidos se conservan mientras tengan referencias |
| Sentinel | Network First con plazo de 4,5 s para el endpoint público. Respuesta JSON acotada a 256 KiB. Se marca la respuesta de reserva con su fecha de consulta y se comprueba la antigüedad al presentarla |
| Audio | Descarga explícita o reproducción. La política continúa sirviendo solicitudes HTTP Range de la copia guardada |
| Rutas privadas, API autenticada y destinos externos | Excluidos del almacén del worker. Las rutas administrativas conocidas pueden mostrar el centro ante pérdida de red |

Se contempló Stale While Revalidate para contenido informativo. Las consultas conservan Network First para que un corte guardado no parezca una actualización reciente. Lite suprime consultas de clima de portada por defecto y permite iniciarlas voluntariamente.

El peso de cada paquete corresponde a archivos decodificados del artefacto. El total de la interfaz deduplica por huella y excluye metadatos y el caché temporal. Una edición antigua que se descargó explícitamente permanece consultable hasta que se decide actualizarla o quitarla. Una navegación sin su recurso puede mostrar el centro. El navegador puede eliminar sus almacenes por cuota o por solicitud del usuario.

Se excluyen solicitudes distintas de GET, cabeceras de autorización o API y parámetros comunes de sesión y acuses. Los recursos privados, imágenes de evidencias y respuestas de Supabase no forman parte del inventario. Las URLs de navegación alojadas en Cloudflare Pages conservan la CSP original, incluso cuando Pages resuelve la extensión HTML mediante una redirección.
