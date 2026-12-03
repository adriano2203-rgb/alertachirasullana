# Privacidad y permisos

Chira Open consulta archivos públicos compilados. La función de Pages solo abre el manifiesto y el archivo de un conjunto expresamente publicado. No utiliza credenciales de Supabase, consultas de usuario, tablas, tokens de sesión ni datos de la bandeja privada. El contrato excluye informes institucionales restringidos, síntomas individuales, fotos, domicilios y otros identificadores personales.

Los recuentos positivos inferiores a cinco quedan suprimidos antes de compilar los archivos. La interfaz conserva el cero publicado. Catálogo, exportaciones, laboratorio y API comparten esas filas. Las consultas pueden cambiar periodo o distrito y no crean totales alternativos de esos grupos. Un conjunto futuro de Chira Report usa celdas no solapadas por distrito y mes, suprime las menores de cinco y tendrá revisión de cruces y de diferencias entre ediciones antes de publicarse. Las fuentes oficiales enlazadas y otros módulos tienen su propio tratamiento.

Una lectura de metadatos en el proyecto Supabase encontró 11 tablas en `public` con RLS, una con permiso SELECT a `anon` y dos con SELECT a `authenticated`. No encontró los esquemas `chira_*` bajo esa consulta. La CI aplica y prueba las migraciones de Report, Alerts, Connect y Academy en una base aislada. Se revisaron la revocación de permisos directos y sus controles de rol. Queda pendiente la validación de pilotos con dos identidades reales antes de autorizar publicación comunitaria.

La función usa la IP que entrega Cloudflare para limitar temporalmente solicitudes por instancia. Mantiene el contador en memoria y descarta ventanas anteriores. Chira Open no registra términos de búsqueda ni añade rastreadores.
