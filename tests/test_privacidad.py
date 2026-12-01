"""Verify the consent paths, provider requests and the separate portal terms."""
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

ROOT = Path(__file__).resolve().parents[1]
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8782').rstrip('/')
CSP = re.search(r'Content-Security-Policy: ([^\n]+)', (ROOT / '_headers').read_text())[1]
TILE = (ROOT / 'icon-192.png').read_bytes()


with sync_playwright() as automation:
    browser = automation.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(viewport={'width': 320, 'height': 820}, service_workers='block')
    requests = []
    errors = []
    context.on('request', lambda request: requests.append(urlsplit(request.url).hostname))
    context.on('page', lambda page: page.on('pageerror', lambda error: errors.append(str(error))))
    context.route(BASE+'/', lambda route: route.fulfill(
        response=route.fetch(), headers={'content-type': 'text/html', 'content-security-policy': CSP}))
    context.route('https://api.open-meteo.com/**', lambda route: route.fulfill(status=503, body='Fixture'))
    context.route('https://tile.openstreetmap.org/**', lambda route: route.fulfill(body=TILE, content_type='image/png'))

    page = context.new_page()
    page.goto(BASE + '/#inicio')
    expect(page.get_by_role('heading', name='Privacidad y cookies')).to_be_visible()
    expect(page.get_by_role('link', name='Necesito atención ahora')).to_be_visible()
    expect(page.locator('.urgent-band a[href="tel:106"]')).to_be_visible()
    assert set(requests) == {urlsplit(BASE).hostname}, requests
    page.get_by_role('button', name='Solo lo necesario').focus()
    page.keyboard.press('Enter')
    expect(page.locator('[data-privacy-notice]')).to_be_hidden()
    expect(page.locator('[data-privacy-return]')).to_be_focused()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    page.goto(BASE + '/#territorio')
    expect(page.get_by_role('button', name='Permitir mapa base')).to_be_visible()
    expect(page.locator('#map-status')).to_contain_text('Mapa base en pausa')
    page.locator('#map-search-input').fill('Calle Pariñas')
    page.locator('#map-search-input').press('Enter')
    expect(page.locator('#map-search-results')).to_contain_text('Pariñas')
    page.goto(BASE + '/#clima')
    expect(page.get_by_role('button', name='Permitir clima', exact=True)).to_be_visible()
    expect(page.locator('#refresh-weather')).to_be_disabled()
    assert set(requests) == {urlsplit(BASE).hostname}, requests

    panel = context.new_page()
    panel.goto(BASE + '/privacidad.html#preferencias')
    expect(panel.get_by_role('checkbox', name=re.compile('Open-Meteo'))).not_to_be_checked()
    expect(panel.get_by_role('checkbox', name=re.compile('OpenStreetMap'))).not_to_be_checked()
    panel.get_by_role('checkbox', name=re.compile('Open-Meteo')).check()
    panel.get_by_role('button', name='Guardar preferencias').click()
    expect(panel.locator('[data-privacy-feedback]')).to_contain_text('Preferencias guardadas')
    expect(page.locator('#refresh-weather')).to_be_enabled()
    page.wait_for_function("() => performance.getEntriesByType('resource').some(entry => entry.name.includes('api.open-meteo.com'))")
    assert 'api.open-meteo.com' in requests and 'tile.openstreetmap.org' not in requests

    page.goto(BASE + '/#territorio')
    page.get_by_role('button', name='Permitir mapa base').click()
    expect(page.locator('#territory-map .leaflet-tile-loaded').first).to_be_visible()
    expect(panel.get_by_role('checkbox', name=re.compile('OpenStreetMap'))).to_be_checked()
    panel.get_by_role('button', name='Solo lo necesario').click()
    expect(page.get_by_role('button', name='Permitir mapa base')).to_be_visible()
    expect(page.locator('#territory-map .leaflet-tile')).to_have_count(0)
    page.goto(BASE + '/#clima')
    expect(page.locator('#refresh-weather')).to_be_disabled()
    assert not page.evaluate("localStorage.getItem('alerta-chira-v2:weather')")

    page.goto(BASE + '/barrio.html#servicios')
    page.locator('#services-map-button').click()
    expect(page.get_by_role('button', name='Permitir mapa base')).to_be_visible()
    expect(page.locator('#service-map .leaflet-tile')).to_have_count(0)
    page.get_by_role('button', name='Permitir mapa base').click()
    expect(page.locator('#service-map .leaflet-tile-loaded').first).to_be_visible()
    panel.get_by_role('button', name='Solo lo necesario').click()
    expect(page.locator('#service-map .leaflet-tile')).to_have_count(0)
    print('PASS consentimiento inicial, opciones independientes, revocación entre pestañas y bloqueo de proveedores')

    context.route(BASE+'/cloud-config.js', lambda route: route.fulfill(
        content_type='application/javascript',
        body="window.ALERTA_CHIRA_SUPABASE={schoolPortalEnabled:true,url:'https://privacidad-pruebas.supabase.co',publishableKey:'sb_publishable_mock-privacy-123456'};"
    ))
    context.route('https://privacidad-pruebas.supabase.co/**', lambda route: route.abort())
    page.goto(BASE + '/colegios.html')
    page.locator('#login-email').fill('prueba@ejemplo.invalid')
    page.locator('#login-password').fill('credencial-ficticia')
    page.locator('#login-submit').click()
    expect(page.locator('#accept-portal-terms')).to_be_focused()
    assert 'privacidad-pruebas.supabase.co' not in requests
    page.locator('#accept-portal-terms').check()
    with page.expect_request(lambda request: 'privacidad-pruebas.supabase.co/auth/' in request.url):
        page.locator('#login-submit').click()
    assert not errors, errors
    print('PASS el portal solicita términos por separado antes de llamar a Supabase')

    public = browser.new_page(java_script_enabled=False)
    public.goto(BASE + '/salud-facil.html')
    expect(public.get_by_role('link', name='Llamar al 106 · SAMU')).to_be_visible()
    expect(public.get_by_role('link', name='Privacidad y cookies')).to_be_visible()
    print('PASS emergencia y enlaces legales sin JavaScript')

    cached_context = browser.new_context()
    cached = cached_context.new_page()
    cached.goto(BASE + '/salud-facil.html')
    cached.evaluate('navigator.serviceWorker.ready')
    cached.wait_for_function('() => !!navigator.serviceWorker.controller')
    cached_context.set_offline(True)
    cached.goto(BASE + '/privacidad.html#preferencias')
    expect(cached.get_by_role('heading', name='Tus preferencias')).to_be_visible()
    cached.get_by_role('link', name='Términos y condiciones').click()
    expect(cached.get_by_role('heading', name='Términos y condiciones')).to_be_visible()
    print('PASS preferencias y términos disponibles sin conexión después de preparar la caché')
