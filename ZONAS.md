# Mapa y moderación de zonas

En **Mapa del territorio**, busca una calle, barrio, lugar o coordenadas como `-4.903,-80.685`. Elige un resultado para centrar el mapa y usar la ubicación correspondiente al abrir Google Maps. La cobertura de direcciones depende del catálogo local. Si falta una dirección, puedes abrir la búsqueda en Google Maps o señalar el punto en el mapa.

Para proponer un área, pulsa **Seleccionar zona** y toca el mapa, o elige **Usar centro del mapa**. La cuadrícula mide aproximadamente 1 km por lado. Elige dengue o leptospirosis, selecciona el indicio y pulsa **Enviar a revisión**. Puedes consultar el estado en **Mis propuestas** desde la sesión original.

La selección usa los límites censales de referencia de los ocho distritos. La cuadrícula corresponde al distrito que contiene su centro. El servidor guarda el identificador de la celda, la categoría y un indicio de una lista. En el mapa público se muestra la zona, el distrito, la categoría y la fecha de revisión. Las zonas indican reportes de condiciones ambientales. La vigilancia oficial se consulta en **Situación sanitaria**.

## Activar en el proyecto de Supabase y Cloudflare Pages

1. Instala [05-zonas-comunitarias.sql](supabase/05-zonas-comunitarias.sql) si las tablas de zonas todavía no existen. Requiere el módulo del portal que crea `colegio_es_admin()`. La instalación prepara el esquema con los envíos cerrados en la base de datos. Si vuelves a ejecutar esta migración, los envíos quedan cerrados.
2. Completa el CAPTCHA del portal, incluida la comprobación del inicio de sesión en el sitio publicado. [Configuración de Turnstile](PORTAL_COLEGIOS.md#activar-el-captcha-para-colegios-y-administración)
3. Con la protección CAPTCHA activa en **Supabase → Authentication**, habilita **Allow anonymous sign-ins**. Para permitir los envíos, ejecuta esta instrucción desde **SQL Editor**.

   ```sql
   grant execute on function public.zonas_enviar(uuid,smallint,smallint,text,text) to authenticated;
   ```

4. Cambia `zonesEnabled` a `true` en `cloud-config.js` y publica el cambio en la rama de producción. `communityEnabled` controla el módulo independiente de reportes ambientales.
5. Desde un navegador, envía una propuesta de prueba y comprueba que queda pendiente. Entra con tu cuenta administradora al **Portal de colegios → Moderación de zonas**, pulsa **Consultar zonas** y revisa la ubicación aproximada y el indicio. **Aprobar y publicar** incorpora la zona al mapa de visitantes. Compruébalo en otra sesión. **Rechazar** conserva la propuesta fuera del mapa. En el filtro **Aprobadas**, **Retirar del mapa** permite corregir una publicación.

Los envíos requieren una sesión verificada. El servidor valida la zona y aplica un límite de cinco propuestas por sesión en 24 horas. Una propuesta repetida para la misma zona y categoría no crea un duplicado mientras la anterior esté pendiente o aprobada. **Borrar mis datos** también elimina las propuestas vinculadas a la sesión actual.

## Fuentes cartográficas

- Límites censales de INEI publicados en los servicios del Ministerio de Economía y Finanzas. Se utiliza la capa **Límite Distrital**, filtrada por los códigos `200601` a `200608`. Los límites sirven como referencia. [Capa MEF](https://ws.mineco.gob.pe/server/rest/services/cartografia_base_limites/MapServer/3)
- El índice local de direcciones y lugares y el mapa base contienen datos © colaboradores de OpenStreetMap. El índice se derivó de la descarga de Perú de Geofabrik y se distribuye con la licencia ODbL 1.0. [Atribución de OpenStreetMap](https://www.openstreetmap.org/copyright) · [Datos fuente de Geofabrik](https://download.geofabrik.de/south-america/peru.html) · [Licencia ODbL](https://opendatacommons.org/licenses/odbl/1-0/)

El índice incluido en el ZIP permite buscar sin una clave de Google. Las teselas del mapa y abrir Google Maps requieren conexión. Para regenerar los datos, instala `osmium` en un entorno de Python y ejecuta `python scripts/generar-datos-zonas.py distritos.geojson peru.osm.pbf`. El script actualiza el catálogo y las celdas de la migración.

## Pruebas

Con un servidor local en el puerto 8774, ejecuta `python tests/test_zonas.py` para probar la búsqueda, el envío con CAPTCHA y la moderación en Chromium con una API simulada. En una base PostgreSQL vacía de pruebas, ejecuta `psql -f tests/test_zonas_policies.sql` para comprobar los roles y las transiciones en la base.
