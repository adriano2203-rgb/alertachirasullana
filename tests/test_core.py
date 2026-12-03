"""Integración de los controles del mapa y la alternativa privada de sugerencias."""
import re
import sys
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM
base=sys.argv[1].rstrip('/')
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=CHROMIUM)
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True)
    page=context.new_page()
    tiles=[]
    page.on('request',lambda request:tiles.append(request.url) if 'tile.openstreetmap.org' in request.url else None)
    page.goto(base+'/connect.html')
    page.locator('#connect-map-open').tap()
    canvas=page.locator('#connect-leaflet')
    expect(canvas).to_have_class(re.compile('leaflet-container'))
    expect(page.locator('#connect-base-status')).to_contain_text('autorización')
    pane=canvas.locator('.leaflet-map-pane')
    before=pane.get_attribute('style')
    canvas.focus()
    page.keyboard.press('ArrowLeft')
    expect(pane).not_to_have_attribute('style',before)
    canvas.locator('.leaflet-control-zoom-out').tap()
    page.locator('#connect-map-district').select_option('200607')
    expect(page.locator('#connect-map-caption')).to_have_text('Querecotillo')
    assert not tiles
    page.goto(base+'/atlas.html?modo=lite')
    expect(page.get_by_role('button',name='Permitir mapa base')).to_be_visible()
    page.locator('#atlas-load-map').tap()
    expect(page.locator('#atlas-map')).to_be_visible()
    page.locator('#atlas-home-view').tap()
    assert not tiles
    page.goto(base+'/privacidad.html#estado')
    page.locator('#core-check').click()
    expect(page.locator('#core-checked')).to_contain_text('Perú')
    expect(page.locator('#core-services')).to_contain_text('Pendiente de piloto')
    page.get_by_text('Reportar un problema o sugerir una mejora').click()
    page.get_by_label('¿Qué ocurrió?').fill('Texto de prueba local.')
    with page.expect_download() as downloaded:
        page.get_by_role('button',name='Descargar descripción').click()
    assert downloaded.value.suggested_filename.endswith('.txt')
    browser.close()
print('PASS mapas bajo demanda, teclado, zoom táctil, alcance público, privacidad y descarga de sugerencia')
