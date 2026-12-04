"""Check the basemap state against real WebGL rendering and controlled network failures."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM
from map_fixtures import CORS, PROVIDER, provider

BASE = sys.argv[1].rstrip('/')
LEGACY = "localStorage.setItem('alerta-chira-v2:privacidad', JSON.stringify({version:1,weather:true,map:true}))"
CONSENT = LEGACY.replace('version:1', 'version:2')
STYLE = PROVIDER+'/styles/**'
PNG = (Path(__file__).resolve().parents[1]/'icon-192.png').read_bytes()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(viewport={'width':390,'height':844}, has_touch=True, service_workers='block')
    context.add_init_script(LEGACY)
    traffic = []
    errors = []
    context.on('request', lambda request: traffic.append(request.url))
    context.route(PROVIDER+'/**', provider)
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE+'/atlas.html?modo=lite')
    page.locator('#atlas-load-map').click()
    status = page.locator('#atlas-base-status')
    expect(status).to_have_attribute('data-map-base','consent')
    assert not any(url.startswith(PROVIDER) or '/vendor/maplibre/' in url for url in traffic)
    page.get_by_role('button',name='Permitir mapa base').click()
    expect(status).to_have_attribute('data-map-base','local')
    assert not any(url.startswith(PROVIDER) for url in traffic)
    for response, expected in [(403,'blocked'),(429,'error'),(503,'error'),(200,'error')]:
        page.route(STYLE,lambda route: route.fulfill(status=response,headers=CORS,body=PNG,content_type='image/png'))
        page.get_by_role('button',name='Cargar mapa base' if response==403 else 'Reintentar mapa base').click()
        expect(status).to_have_attribute('data-map-base',expected,timeout=18000)
        expect(page.locator('#atlas-map canvas.maplibregl-canvas')).to_have_count(0)
        expect(page.locator('#atlas-map .leaflet-overlay-pane canvas').first).to_be_visible()
        page.unroute(STYLE)
    # Valid styles and HTTP 200 image bodies still cannot masquerade as vector tiles.
    page.route(PROVIDER+'/fixture/**',lambda route: route.fulfill(headers=CORS,body=PNG,content_type='image/png'))
    page.get_by_role('button',name='Reintentar mapa base').click()
    expect(status).to_have_attribute('data-map-base','error',timeout=18000)
    page.unroute(PROVIDER+'/fixture/**')
    # A valid vector tile with empty displayed coverage has its own state.
    page.route(STYLE,lambda route: provider(route,fill=False))
    page.get_by_role('button',name='Reintentar mapa base').click()
    expect(status).to_have_attribute('data-map-base','coverage',timeout=18000)
    page.unroute(STYLE)
    page.get_by_role('button',name='Reintentar mapa base').click()
    expect(status).to_have_attribute('data-map-base','ready',timeout=18000)
    expect(page.locator('#atlas-attribution a[href="https://openfreemap.org/"]')).to_be_visible()
    page.evaluate("document.documentElement.dataset.theme='dark'")
    expect(status).to_have_attribute('data-map-base','ready',timeout=18000)
    assert PROVIDER+'/styles/dark' in traffic
    context.set_offline(True)
    expect(status).to_have_attribute('data-map-base','offline')
    expect(page.locator('#atlas-map canvas.maplibregl-canvas')).to_have_count(0)
    expect(page.locator('#atlas-map .leaflet-overlay-pane canvas').first).to_be_visible()
    context.set_offline(False)
    expect(status).to_have_attribute('data-map-base','local')
    assert not errors, errors
    context.close()

    no_gl = browser.new_context(service_workers='block')
    no_gl.add_init_script(CONSENT + """
        const originalContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            if (type.startsWith('webgl')) return null;
            return originalContext.call(this, type, ...args);
        };
    """)
    page = no_gl.new_page()
    traffic.clear()
    page.on('request',lambda request: traffic.append(request.url))
    page.goto(BASE+'/atlas.html')
    expect(page.locator('#atlas-base-status')).to_have_attribute('data-map-base','webgl')
    expect(page.locator('#atlas-map .leaflet-overlay-pane canvas').first).to_be_visible()
    assert not any(url.startswith(PROVIDER) or '/vendor/maplibre/' in url for url in traffic)
    browser.close()
print('PASS migración del consentimiento, Lite, 403/429/503, PNG 200, cobertura, WebGL, temas y desconexión')
