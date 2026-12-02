"""Modes, download integrity, quota handling, local drafts and safe offline navigation."""
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import CHROMIUM, go_offline, go_online

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8891'
ROOT = Path(__file__).resolve().parents[1]
AXE = ROOT / 'node_modules/axe-core/axe.min.js'
SHOTS = os.environ.get('LITE_SCREENSHOTS')


def pack(page, name):
    return page.locator(f'.lite-pack[data-id="{name}"]')


def saved(row):
    expect(row).to_contain_text('Disponible sin conexión', timeout=25000)


def screenshot(page, name):
    if SHOTS:
        page.screenshot(path=Path(SHOTS)/name, animations='disabled')


def axe(page):
    issues = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(x=>x.target)])""")
    assert not issues, issues


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROMIUM)
    ctx = browser.new_context(viewport={'width':390,'height':860}, reduced_motion='reduce')
    page = ctx.new_page()
    page.add_init_script(path=AXE)
    requests = []
    page.on('request', lambda request: requests.append(request.url))
    page.goto(BASE+'/?modo=lite')
    expect(page.get_by_role('heading', name='Salud y prevención en Sullana')).to_be_visible()
    expect(page.locator('html')).to_have_attribute('data-chira-mode', 'lite')
    expect(page.locator('[data-standard-art]')).to_be_hidden()
    assert not any(path.endswith(('.woff2','.webp','.mp3','leaflet.js','sullana.json')) for path in requests), requests
    screenshot(page,'02-inicio-lite.png')
    page.goto(BASE+'/offline-centro.html')
    academy=pack(page,'academy')
    expect(academy).to_contain_text('Sin guardar',timeout=25000)
    for width in (320,390,768,1366,1920):
        page.set_viewport_size({'width':width,'height':860})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    for theme in ('light','dark'):
        page.set_viewport_size({'width':390,'height':860})
        page.emulate_media(color_scheme=theme)
        axe(page)
    page.emulate_media(color_scheme='light')
    expect(page.get_by_role('radio',name='Estándar')).to_be_checked()
    page.keyboard.press('Tab')
    expect(page.get_by_role('link',name='Saltar al contenido')).to_be_focused()
    page.get_by_role('radio',name='Estándar').focus()
    page.keyboard.press('ArrowDown')
    expect(page.get_by_role('radio',name='Lite',exact=False)).to_be_checked()
    page.get_by_role('button',name='Aplicar modo').click()
    expect(page.get_by_text('Modo guardado en este navegador.')).to_be_visible()
    page.reload()
    expect(page.get_by_role('radio',name='Lite',exact=False)).to_be_checked()

    second = ctx.new_page()
    second.goto(BASE+'/offline-centro.html')
    academy_two=pack(second,'academy')
    expect(academy_two).to_be_visible(timeout=20000)
    academy.get_by_role('button',name='Guardar',exact=True).click()
    saved(academy)
    saved(academy_two)
    expect(academy_two.get_by_role('link',name='Abrir')).to_be_visible()
    expect(page.locator('#lite-usage')).not_to_have_text('0 KB guardados en paquetes.')
    screenshot(page,'03-centro-descargas.png')
    current_mode=page.get_by_role('radio',name='Estándar',exact=False)
    current_mode.check()
    page.get_by_role('button',name='Aplicar modo').click()
    expect(page.locator('#lite-connection')).to_have_text('Con conexión · Estándar')
    go_offline(ctx,page)
    page.goto(BASE+'/academy.html')
    expect(page.get_by_role('heading',name='Aprende a prevenir')).to_be_visible()
    expect(page.locator('.ac-hero img')).to_have_count(0)
    go_online(ctx,page)
    page.goto(BASE+'/offline-centro.html')
    saved(academy)

    worker=ctx.service_workers[0]
    worker.evaluate("""() => {
      const original=Cache.prototype.put;
      Cache.prototype.put=function(request,response){
        if(String(request).includes('__chira_lite_blob__'))
          return Promise.reject(new DOMException('Prueba controlada', 'QuotaExceededError'));
        return original.call(this,request,response);
      };
      self.untestSpace=()=>Cache.prototype.put=original;
    }""")
    directories=pack(page,'directorios')
    directories.get_by_role('button',name='Guardar',exact=True).click()
    expect(page.locator('#lite-status')).to_contain_text('no tiene espacio')
    expect(directories).to_contain_text('Sin guardar')
    saved(academy)
    worker.evaluate('() => self.untestSpace()')

    worker.evaluate("""() => {
      const original=self.fetch;
      self.fetch=function(request,opts){
        if(String(request).endsWith('salud.html'))return Promise.reject(new TypeError('Red interrumpida'));
        return original.call(this,request,opts);
      };
      self.restoreFetch=()=>self.fetch=original;
    }""")
    directories.get_by_role('button',name='Guardar',exact=True).click()
    expect(page.locator('#lite-status')).to_contain_text('Vuelve a intentarlo')
    expect(directories).to_contain_text('Sin guardar')
    worker.evaluate('() => self.restoreFetch()')
    directories.get_by_role('button',name='Guardar',exact=True).click()
    saved(directories)
    worker.evaluate("""async () => {
      const state=await liteRead();
      await liteWrite({...state,packs:{...state.packs,directorios:{...state.packs.directorios,signature:'edicion-anterior'}}});
      const original=OFFLINE.entryMap['salud.html'];
      OFFLINE.entryMap['salud.html']={...original,key:'0'.repeat(32)};
      self.restoreDirectory=()=>OFFLINE.entryMap['salud.html']=original;
    }""")
    page.reload()
    expect(directories).to_contain_text('Actualización disponible')
    directories.get_by_role('button',name='Actualizar',exact=True).click()
    expect(page.locator('#lite-status')).to_contain_text('Hay una edición nueva')
    expect(directories.get_by_role('link',name='Abrir')).to_be_visible()
    worker.evaluate('() => self.restoreDirectory()')
    directories.get_by_role('button',name='Actualizar',exact=True).click()
    saved(directories)
    alarms=pack(page,'alarmas')
    alarms.get_by_role('button',name='Guardar',exact=True).click()
    saved(alarms)
    page.get_by_role('radio',name='Sin conexión',exact=False).check()
    page.get_by_role('button',name='Aplicar modo').click()
    expect(page.locator('#lite-connection')).to_have_text('Modo sin conexión')
    expect(directories.get_by_role('link',name='Abrir')).to_be_visible()
    go_offline(ctx,page)
    page.reload()
    expect(page.locator('#lite-connection')).to_have_text('Sin conexión')
    saved(academy)
    screenshot(page,'04-centro-sin-conexion.png')
    academy.get_by_role('link',name='Abrir').click()
    expect(page.get_by_role('heading',name='Aprende a prevenir')).to_be_visible()
    page.get_by_role('link',name='Empezar por dengue').click()
    page.get_by_role('radio').first.check()
    page.get_by_role('button',name='Comprobar respuesta').click()
    expect(page.get_by_text('Respuesta correcta',exact=True)).to_be_visible()
    page.goto(BASE+'/offline-centro.html')
    academy.get_by_role('button',name='Quitar descarga').click()
    expect(academy).to_contain_text('Sin guardar')
    expect(pack(second,'academy')).to_contain_text('Sin guardar')
    go_online(ctx,page)
    page.get_by_role('radio',name='Estándar',exact=False).check()
    page.get_by_role('button',name='Aplicar modo').click()
    expect(page.locator('#lite-connection')).to_have_text('Con conexión · Estándar')
    page.goto(BASE+'/#inicio')
    expect(page.locator('[data-standard-art]')).to_be_visible()
    screenshot(page,'01-inicio-estandar.png')
    if SHOTS:
        page.set_viewport_size({'width':1366,'height':980})
        expect(page.locator('#home-heading')).to_be_visible()
        screenshot(page,'05-escritorio-estandar.png')
        page.goto(BASE+'/?modo=lite#inicio')
        expect(page.locator('[data-standard-art]')).to_be_hidden()
        screenshot(page,'06-escritorio-lite.png')
        page.goto(BASE+'/offline-centro.html')
        page.emulate_media(color_scheme='dark')
        expect(pack(page,'alarmas')).to_be_visible()
        screenshot(page,'07-escritorio-descargas-oscuro.png')
        page.emulate_media(color_scheme='light')
        page.set_viewport_size({'width':390,'height':860})
    page.goto(BASE+'/atlas.html?modo=lite')
    expect(page.locator('#atlas-rows li').first).to_be_visible()
    expect(page.locator('#atlas-map')).to_be_hidden()
    page.get_by_role('button', name='Cargar mapa interactivo').click()
    expect(page.locator('#atlas-map.leaflet-container')).to_be_visible()
    ctx.close()
    print('PASS Lite 320–1920, axe, preferencias persistentes, descarga y borrado entre pestañas, cuota, fallo, reconexión y Academy offline')

    ctx=browser.new_context(service_workers='block')
    ctx.route('**/cloud-config.js',lambda route:route.fulfill(content_type='text/javascript',
      body="window.ALERTA_CHIRA_SUPABASE={url:'https://pruebas.supabase.co',publishableKey:'prueba',turnstileSiteKey:'test',chiraReportPilotEnabled:true};"))
    ctx.route('**/turnstile.js',lambda route:route.fulfill(content_type='text/javascript',
      body="window.AlertaChiraTurnstile={validKey:()=>true,verify:async()=> 'fixture'};"))
    attempts=[]
    def remote(route):
        import json
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type'}
        if route.request.method=='OPTIONS':
            return route.fulfill(status=204,headers=headers)
        body=json.loads(route.request.post_data)
        if body['action']=='status':
            return route.fulfill(json={'intake':True,'statistics':False},headers=headers)
        attempts.append(body)
        if len(attempts)==1:
            return route.fulfill(status=503,json={'error':'unavailable'},headers=headers)
        return route.fulfill(json={'code':'a'*32},headers=headers)
    ctx.route('https://pruebas.supabase.co/**',remote)
    page=ctx.new_page()
    page.goto(BASE+'/reporte.html')
    expect(page.locator('#report-active')).to_be_visible()
    page.get_by_text('Borradores de incidencias',exact=True).click()
    page.get_by_label('Tipo de problema del borrador').select_option('residuos')
    page.get_by_label('Descripción del borrador').fill('Residuos acumulados en una zona pública del distrito.')
    page.get_by_role('button',name='Guardar borrador').click()
    expect(page.locator('#draft-status')).to_contain_text('Envío pendiente')
    assert not attempts
    page.reload()
    page.get_by_text('Borradores de incidencias',exact=True).click()
    page.locator('#draft-list summary').click()
    page.get_by_role('button',name='Enviar con verificación').click()
    expect(page.locator('#draft-status')).to_contain_text('permanece')
    expect(page.locator('#receipt-title')).to_be_hidden()
    page.locator('#draft-list summary').click()
    page.get_by_role('button',name='Enviar con verificación').click()
    expect(page.locator('#receipt-title')).to_be_visible()
    expect(page.locator('#draft-list')).to_contain_text('Aún no hay borradores guardados.')
    assert len(attempts)==2 and attempts[0]['nonce']==attempts[1]['nonce']
    assert not any(item['grid'] or item['photo'] for item in attempts)
    ctx.close()
    print('PASS borrador persistente, consentimiento explícito, fallo de envío, nonce de reintento y acuse confirmado')
