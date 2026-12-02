"""Playwright integration tests for Guía del barrio and its offline mode."""
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8769').rstrip('/')
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(Path(__file__).resolve().parents[1]/'_headers').read_text())[1]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page = context.new_page()
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.route('https://tile.openstreetmap.org/**',lambda route:
               route.fulfill(body=(Path(__file__).resolve().parents[1]/'icon-192.png').read_bytes(),content_type='image/png'))
    page.route(BASE+'/barrio.html*',lambda route:route.fulfill(response=route.fetch(),
               headers={'content-type':'text/html','content-security-policy':CSP}))
    page.add_init_script("window.print=()=>{window.printRequested=true;}")
    page.goto(BASE+'/#inicio',wait_until='domcontentloaded')
    page.get_by_role('link',name='Comunidad',exact=True).click()
    page.locator('.view.active').get_by_role('link',name='Guía del barrio',exact=False).click()
    expect(page.get_by_role('heading',name='Cuida tu barrio')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(page.locator('#event-list')).to_contain_text('Sin jornadas próximas')
    expect(page.locator('#announcement-list a')).to_have_count(3)

    page.locator('#guia-aniego summary').tap()
    expect(page.locator('#guia-aniego ol')).to_be_visible()
    page.locator('#guia-aniego').get_by_role('link',name='Ver audio y ficha').tap()
    expect(page).to_have_url(re.compile('#ficha-aniego$'))
    card = page.locator('#ficha-aniego')
    share = parse_qs(urlparse(card.locator('[data-share]').get_attribute('href')).query)['text'][0]
    assert 'Después de un aniego' in share and 'alimentos' in share
    card.get_by_role('button',name='Imprimir ficha').tap()
    assert page.evaluate('window.printRequested')
    page.emulate_media(media='print')
    expect(page.locator('#print-sheet h1')).to_have_text('Después de un aniego')
    expect(page.locator('#print-sheet li')).to_have_count(3)
    expect(page.locator('#print-sheet')).to_be_visible()
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    page.emulate_media(media='screen')
    expect(page.locator('#print-sheet')).to_be_hidden()

    page.select_option('#barrio-district','200602')
    expect(page.locator('#service-list')).to_contain_text('Centro de Salud Bellavista')
    expect(page.locator('#service-list')).not_to_contain_text('Municipalidad Distrital de Salitral')
    page.get_by_role('button',name='Ver en mapa').tap()
    expect(page.locator('#service-map .leaflet-marker-icon')).to_have_count(1)
    expect(page.locator('#service-map .leaflet-popup-content')).to_contain_text('Centro de Salud Bellavista')
    page.select_option('#service-category','agua')
    expect(page.locator('#service-map .leaflet-marker-icon')).to_have_count(0)
    expect(page.locator('#unmapped-services')).to_contain_text('Usa Lista')
    page.get_by_role('button',name='Lista',exact=True).tap()
    expect(page.locator('#service-list')).to_contain_text('Comunicados de EPS Grau')
    expect(page.locator('#service-availability')).to_contain_text('vigencia confirmada')

    page.select_option('#barrio-district','200601')
    expect(page.locator('#history-list')).to_contain_text('Eliminación de criaderos en colegios')
    expect(page.locator('#history-list')).not_to_contain_text('Cieneguillo')
    with page.expect_download() as csv:
        page.get_by_role('button',name='Descargar historial CSV').tap()
    assert 'Eliminación de criaderos' in csv.value.path().read_text(encoding='utf-8-sig')
    with page.expect_download() as calendar:
        page.get_by_role('button',name='Descargar recordatorio').tap()
    assert 'RRULE:FREQ=WEEKLY' in calendar.value.path().read_text()

    page.wait_for_function("async () => Boolean((await navigator.serviceWorker.ready).active)")
    if not page.evaluate('Boolean(navigator.serviceWorker.controller)'):
        page.reload(wait_until='domcontentloaded')
    page.wait_for_function('() => !!navigator.serviceWorker.controller')
    download_pack(page,'barrio')
    page.get_by_role('button',name='Guardar audios para usar sin conexión').click()
    expect(page.get_by_text('Audios disponibles sin conexión.')).to_be_visible()
    page.unroute(BASE+'/barrio.html*')
    go_offline(context,page)
    response=page.reload(wait_until='domcontentloaded')
    assert response.from_service_worker
    assert page.evaluate("fetch('./probe-offline').then(() => false, () => true)")
    expect(page.locator('#barrio-network')).to_be_visible()
    expect(page.locator('#barrio-district')).to_have_value('200601')
    expect(page.locator('#ficha-aniego audio')).to_be_visible()
    partial = page.evaluate("""async () => {
      const result=await fetch('assets/barrio/aniego.mp3',{headers:{Range:'bytes=0-127'}});
      return [result.status,(await result.arrayBuffer()).byteLength,result.headers.get('Content-Range')];
    }""")
    assert partial[0]==206 and partial[1]==128 and partial[2].startswith('bytes 0-127/')
    page.locator('#ficha-aniego audio').evaluate('element => element.load()')
    page.wait_for_function("() => document.querySelector('#ficha-aniego audio').readyState >= 2")
    assert page.locator('#ficha-aniego audio').evaluate('element=>element.duration')>10
    assert not errors, errors
    context.close()
    print('PASS guías, impresión, WhatsApp, filtros, mapa, descargas CSV/ICS y audio offline')

    fixture = browser.new_page(viewport={'width':320,'height':760},service_workers='block')
    fixture.route(BASE+'/barrio-datos.js*',lambda route:route.fulfill(body=(
        (Path(__file__).resolve().parents[1]/'barrio-datos.js').read_text() + """
        window.ALERTA_CHIRA_BARRIO.events.push(
          {date:'2099-01-12',district:'200601',status:'programada',name:'Recojo de prueba',place:'Sede de pruebas',organizer:'Organizador de pruebas',source:['Anuncio','https://example.invalid/']},
          {date:'2099-01-13',district:'200601',status:'reprogramada',name:'Jornada movida',place:'Sede de pruebas',organizer:'Organizador de pruebas',source:['Anuncio','https://example.invalid/']},
          {date:'2099-01-14',district:'200601',status:'cancelada',name:'Jornada cancelada',place:'Sede de pruebas',organizer:'Organizador de pruebas',source:['Anuncio','https://example.invalid/']},
          {date:'2001-01-15',district:'200601',status:'programada',name:'Jornada caducada',place:'Sede de pruebas',organizer:'Organizador de pruebas',source:['Anuncio','https://example.invalid/']}
        );
        window.ALERTA_CHIRA_BARRIO.services.push(
          {id:'punto-prueba',district:'200601',category:'agua',name:'Punto temporal de prueba',note:'Registro de prueba',starts:'2000-01-01',until:'2099-12-31',source:['Anuncio','https://example.invalid/']},
          {id:'punto-caducado',district:'200601',category:'agua',name:'Punto vencido de prueba',note:'Registro de prueba',starts:'2000-01-01',until:'2001-12-31',source:['Anuncio','https://example.invalid/']}
        );
        """),content_type='application/javascript'))
    fixture.goto(BASE+'/barrio.html?distrito=200601')
    expect(fixture.locator('.agenda-event')).to_have_count(3)
    expect(fixture.locator('#event-list')).to_contain_text('Reprogramada')
    expect(fixture.locator('#event-list')).to_contain_text('Cancelada')
    expect(fixture.locator('#event-list')).not_to_contain_text('Jornada caducada')
    expect(fixture.locator('#service-list')).to_contain_text('Punto temporal de prueba')
    expect(fixture.locator('#service-list')).not_to_contain_text('Punto vencido de prueba')
    fixture.select_option('#barrio-district','200602')
    expect(fixture.locator('#event-list')).to_contain_text('Sin jornadas próximas')
    assert fixture.evaluate('document.documentElement.scrollWidth<=innerWidth')
    print('PASS agenda programada/reprogramada/cancelada, vigencia y layout de 320 px')
    browser.close()
