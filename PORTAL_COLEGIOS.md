# Portal privado de colegios

Alerta Chira 4.3.0 añade **Portal de colegios** en el menú y en **Acción comunitaria**. Una cuenta institucional entra por correo y contraseña. Cada colegio puede subir, consultar, descargar y eliminar sus evidencias. La cuenta administradora puede vincular colegios con cuentas de Supabase Auth, reasignar la cuenta de un colegio, suspender o reactivar el acceso y revisar sus archivos.

## Activar en Supabase

1. En el proyecto de Supabase, abre **SQL Editor** y ejecuta [04-portal-colegios.sql](supabase/04-portal-colegios.sql). Crea las tablas, las funciones administrativas y el bucket privado `colegios-evidencias`. Este paso es independiente de los reportes comunitarios.
2. En **Authentication → Users**, crea y confirma tu cuenta administradora. Usa tu correo personal de administración. Registra ese correo en el siguiente SQL y ejecútalo desde el SQL Editor. La consulta debe devolver el identificador de tu cuenta.

   ```sql
   insert into public.colegio_administradores (usuario_id)
   select id from auth.users
   where lower(email) = lower('TU_CORREO_ADMINISTRADOR')
     and email_confirmed_at is not null
     and not is_anonymous
   on conflict (usuario_id) do update set usuario_id = excluded.usuario_id
   returning usuario_id;
   ```

3. Edita [cloud-config.js](cloud-config.js). Cambia `schoolPortalEnabled` a `true` y coloca la URL del proyecto y la clave **publicable** `sb_publishable_…`. Conserva los valores de comunidad que ya uses. Las contraseñas y las claves secretas de Supabase se administran en Supabase.
4. Publica los archivos del sitio en tu alojamiento HTTPS, por ejemplo en el proyecto Netlify que ya usas para Alerta Chira. Los usuarios de los colegios pueden usar directamente `/colegios.html`.

## Activar el CAPTCHA para colegios y administración

1. En **Cloudflare → Turnstile → Add widget**, elige **Managed** y agrega el hostname `alertachirasullana.netlify.app`. Si usas otro dominio para abrir el portal, agrega también ese hostname. [Guía de Cloudflare](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/)
2. Copia la **Site Key** pública del widget a `turnstileSiteKey` en `cloud-config.js`. Publica el cambio en `main` de GitHub, espera el despliegue en Netlify y comprueba que el CAPTCHA cargue al pulsar **Entrar al portal** en el [portal publicado](https://alertachirasullana.netlify.app/colegios.html).
3. Cuando el sitio publicado ya pueda generar el token, abre **Supabase → Settings → Authentication → Bot and Abuse Protection**. Activa **Enable CAPTCHA protection**, elige **Cloudflare Turnstile** y guarda ahí la **Secret Key** del mismo widget. Si el mismo proyecto de Auth sirve a otro sitio, comprueba que ese sitio también envíe el token antes de activar esta protección. [Guía de Supabase](https://supabase.com/docs/guides/auth/auth-captcha)
4. Verifica el acceso del administrador y de un colegio de prueba en sesiones separadas. Confirma que una solicitud de inicio de sesión de tu cuenta de prueba sin token sea rechazada y que el acceso con Turnstile funcione.

El módulo comunitario puede usar la misma Site Key cuando se habilite. Las páginas de salud y las funciones locales se abren directamente.

## Proteger el acceso de administración

Ejecuta [09-colegios-mfa.sql](supabase/09-colegios-mfa.sql) después de publicar el portal con verificación en dos pasos. En el portal, entra con tu correo y contraseña, elige **Configurar aplicación autenticadora**, escanea el QR e introduce el código de seis dígitos. Si haces todo en el mismo teléfono, pulsa **Copiar clave** y agrégala en la aplicación como una cuenta basada en el tiempo. Cuando este paso queda a medias, puedes introducir el código del autenticador que ya agregaste o elegir **Generar un QR nuevo**. Si pierdes el teléfono, la persona propietaria del proyecto debe verificar la identidad de la cuenta antes de retirar el factor anterior con la API de administración de Supabase. Después, la persona puede configurar otro factor en el portal. [Eliminar un factor de MFA](https://supabase.com/docs/reference/javascript/auth-admin-mfa-deletefactor)

## Incorporar un colegio

1. Crea una cuenta institucional confirmada en **Authentication → Users** y entrega la credencial por un canal privado. Usa una cuenta diferente por colegio. El archivo ZIP no incluye credenciales.
2. Entra con tu cuenta administradora al **Portal de colegios**. En **Vincular un colegio**, escribe el nombre y el correo de la cuenta confirmada.
3. Ingresa como ese colegio en otra sesión del navegador. Sube un archivo de prueba y comprueba que puedes verlo en esa cuenta y en administración. Ingresa con la cuenta de otro colegio y comprueba que su lista es independiente.
4. La opción **Suspender acceso** corta el acceso del colegio en el servidor y conserva sus archivos para administración. Para cambiar el correo de acceso, crea primero la cuenta nueva y usa **Editar colegio**. Los archivos siguen asociados al colegio.

## Archivos, privacidad y caché

- Se admiten JPG, PNG, WebP, GIF, MP4, WebM, PDF, CSV y XLSX. El cupo es de 50 MiB por archivo y de 250 MiB o 200 archivos por colegio.
- Para habilitar las cargas, despliega `colegio-evidencia` en Supabase Edge Functions y aplica [11-evidencias-verificadas.sql](supabase/11-evidencias-verificadas.sql). El servidor valida el formato y el cupo antes de guardar el archivo.
- Cada archivo vive en la carpeta privada del colegio en Supabase Storage. Las reglas comprueban la cuenta y el colegio también cuando alguien intenta solicitar una ruta manualmente.
- El service worker conserva la interfaz del portal. Los archivos y la sesión del colegio no se guardan en `localStorage` ni en la caché de la aplicación. Abrir o recargar el portal requiere conexión y una nueva sesión.
- Define con los colegios qué documentos se pueden recoger y durante cuánto tiempo. Evita evidencias con estudiantes identificables o datos de salud sin la autorización correspondiente.

## Verificación local

```bash
npm run test:syntax
python -m http.server 8768
```

En otra terminal, ejecuta `python tests/test_colegios.py`. La prueba abre Chromium y usa el SDK de Supabase con una API simulada. El archivo `tests/test_colegios_policies.sql` permite verificar las reglas en una base vacía de PostgreSQL y usa tablas simuladas de Auth y Storage. Antes de recoger evidencias reales, valida el flujo completo en el proyecto de Supabase con dos cuentas institucionales de prueba y tu cuenta administradora.
