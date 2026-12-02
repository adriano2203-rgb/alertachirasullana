"""Navegación del artefacto real. Las respuestas de notificación del sistema se prueban en Node."""
import re
import sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline, go_online

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8874'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'


def check_accessibility(page, width):
    page.set_viewport_size({'width': width, 'height': 850})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    violations = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        issue => [issue.id,issue.nodes.map(node=>node.target)])""")
    assert not violations, (width, violations)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(service_workers='block', reduced_motion='reduce')
    context.route('https://*.supabase.co/**', lambda route: route.abort())
    page = context.new_page()
    page.add_init_script(path=AXE)
    page.add_init_script("""(() => {
      window.permissionsAsked=0;
      if ('Notification' in window) Notification.requestPermission=() => {
        window.permissionsAsked++;
        return Promise.resolve('denied');
      };
    })()""")
    problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))
    for w in (320, 390, 768, 1440):
        page.set_viewport_size({'width': w, 'height': 900})
        page.goto(BASE + '/#inicio')
        bell = page.get_by_role('button', name='Notificaciones', exact=True)
        expect(bell).to_be_visible()
        expect(page.locator('#district-select')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), w
    bell.press('Enter')
    panel = page.get_by_role('dialog', name='Notificaciones')
    expect(panel).to_be_visible()
    expect(panel.locator('.alerts-row').first).to_be_visible()
    assert page.locator('.alerts-popover').evaluate('el=>el.getAnimations().length') == 0
    expect(panel.get_by_role('button', name='Cerrar notificaciones')).to_be_focused()
    check_accessibility(page,390)
    page.keyboard.press('Escape')
    expect(bell).to_be_focused()
    bell.click()
    panel.get_by_role('link', name='Ver historial').click()
    expect(page.get_by_role('heading', name='Chira Alerts')).to_be_visible()
    expect(page.locator('#alerts-list .alerts-row').first).to_be_visible()
    page.locator('#alerts-category').select_option('weather')
    page.locator('#alerts-district').select_option('200602')
    expect(page.locator('#alerts-list .alerts-row')).to_have_count(1)
    expect(page.locator('#alerts-list')).to_contain_text('Archivo')
    expect(page.locator('#alerts-list')).not_to_contain_text('Prioridad alta')
    page.locator('#alerts-state').select_option('unread')
    page.locator('#alerts-mark-all').click()
    expect(page.locator('#alerts-empty')).to_be_visible()
    page.reload()
    expect(page.locator('#alerts-list .alerts-row').first).to_be_visible()
    expect(page.locator('#alerts-list li').filter(has_text='Nivel 4').get_by_role('button')).to_have_count(0)
    print('PASS campana, teclado, estados de lectura persistentes, filtros y ausencia de avisos meteorológicos archivados como vigentes')

    page.get_by_role('link', name='Preferencias', exact=True).click()
    expect(page.locator('#alerts-push-status')).to_contain_text(re.compile(r'desactivado|bandeja web'))
    expect(page.locator('#alerts-subscribe')).to_be_hidden()
    expect(page.locator('#alerts-watch-form')).to_be_hidden()
    assert page.evaluate('window.permissionsAsked') == 0
    page.locator('#alerts-pref-district').select_option('200607')
    page.get_by_role('checkbox', name='Recordatorios de prevención', exact=False).check()
    page.locator('#alerts-quiet-from').fill('21:00')
    page.locator('#alerts-save').click()
    expect(page.locator('#alerts-pref-status')).to_contain_text('dos horas')
    page.locator('#alerts-quiet-to').fill('06:00')
    page.locator('#alerts-save').click()
    expect(page.locator('#alerts-pref-status')).to_contain_text('guardadas')
    stored = page.evaluate("JSON.parse(localStorage.getItem('alerta-chira-v2:alerts-preferences'))")
    assert stored['quietTo'] == '06:00' and stored['district'] == '200607'
    assert 'report' not in stored['categories']
    for w in (320,390,768,1440):
        check_accessibility(page,w)
    page.get_by_role('combobox',name='Tema').select_option('dark')
    check_accessibility(page,390)
    assert not problems, problems
    context.close()
    print('PASS móvil, contraste en ambos temas, horario de silencio, ausencia de peticiones de permisos y alternativas dentro de la web')

    context = browser.new_context()
    today = datetime.now(ZoneInfo('America/Lima')).date()
    notice = {
        'distrito':'200601', 'titulo':'Registro aislado para la prueba',
        'resumen':'Ejemplo exclusivo de la suite de reconexión.', 'organismo':'MINSA',
        'fuente_url':'https://www.gob.pe/minsa', 'fecha_fuente':str(today-timedelta(days=1)),
        'vigente_hasta':str(today+timedelta(days=1)),
    }
    context.route('https://*.supabase.co/rest/v1/avisos_salud?*', lambda route: route.fulfill(
        json=[notice], headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey'}))
    page = context.new_page()
    page.goto(BASE + '/alerts.html')
    live = page.locator('#alerts-list li').filter(has_text=notice['titulo'])
    expect(live).to_contain_text('Vigente')
    page.wait_for_function('() => Boolean(navigator.serviceWorker.controller)', timeout=20000)
    download_pack(page,'alerts')
    go_offline(context,page)
    reload=page.reload()
    assert reload.ok and reload.from_service_worker
    expect(page.locator('#alerts-list .alerts-row').first).to_be_visible()
    expect(page.locator('#alerts-feed-status')).to_contain_text('no están disponibles')
    expect(live).to_contain_text('Archivo')
    go_online(context,page)
    expect(live).to_contain_text('Vigente')
    assert not page.evaluate("""async () => {const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('alerta-chira-v')));
      return (await cache.keys()).some(request=>request.url.includes('/functions/')||request.headers.has('Authorization'));}""")
    context.close()
    print('PASS PWA con service worker existente, publicaciones offline y reconexión sin caché de datos privados')
