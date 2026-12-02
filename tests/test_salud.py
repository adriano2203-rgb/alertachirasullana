"""Playwright checks for access to care, the consultation sheet and local follow-up."""
import re
import sys
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline, go_online

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8771').rstrip('/')
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(Path(__file__).resolve().parents[1]/'_headers').read_text())[1]
PLAN_KEY = 'alerta-chira-v2:care-plan'

with sync_playwright() as p:
    chromium = p.chromium.launch(executable_path=CHROMIUM)
    context = chromium.new_context(viewport={'width':320,'height':720}, has_touch=True,
                                   is_mobile=True, reduced_motion='reduce')
    page = context.new_page()
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    def enforce_csp(route):
        route.fulfill(response=route.fetch(),headers={
            'content-type':'text/html','content-security-policy':CSP})
    page.route(BASE+'/',enforce_csp)
    page.route(BASE+'/salud.html*',enforce_csp)
    page.route('https://api.open-meteo.com/**',lambda route:route.abort())
    page.add_init_script("""window.print=()=>{window.printRequested=true;};
        window.locationRequests=0;
        navigator.geolocation.getCurrentPosition=()=>{window.locationRequests++;};
        navigator.geolocation.watchPosition=()=>{window.locationRequests++;};""")
    page.goto(BASE+'/#evaluacion')
    expect(page.locator('#care-link')).to_be_visible()
    expect(page.locator('#eval-live-warning')).to_be_hidden()
    page.select_option('#district-select','Bellavista')
    page.locator('input[value="fiebre"]').check()
    page.locator('input[value="inundacion"]').check()
    page.locator('input[data-kind="alarm"][value="sangrado"]').check()
    warning=page.locator('#eval-live-warning')
    expect(warning).to_be_visible()
    expect(warning.get_by_role('alert')).to_contain_text('Busca atención médica inmediata')
    expect(warning.get_by_role('link',name='Llamar al 106')).to_have_attribute('href','tel:106')
    link = warning.get_by_role('link',name='Buscar atención')
    assert parse_qs(urlparse(link.get_attribute('href')).query)['distrito']==['Bellavista']
    assert warning.evaluate("node => getComputedStyle(node).position")=='sticky'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(page.locator('.result-empty')).to_be_visible()

    page.locator('#eval-days').fill('2')
    page.get_by_role('button',name='Preparar ficha',exact=True).click()
    preview=page.locator('#consult-preview')
    expect(preview).to_contain_text('Inicio de los síntomas')
    expect(preview).to_contain_text('Fiebre')
    expect(preview).to_contain_text('Contacto con charcos')
    expect(preview).to_contain_text('Sangrado')
    page.locator('#consult-note').fill('<nota de prueba>')
    expect(preview).to_contain_text('<nota de prueba>')
    assert not page.evaluate("JSON.stringify(localStorage).includes('nota de prueba')")
    page.locator('#consult-download').click()
    page.locator('#backup-password').fill('contraseña-de-prueba-123')
    page.locator('#backup-repeat').fill('contraseña-de-prueba-123')
    with page.expect_download() as text_file:
        page.locator('#backup-submit').click()
    content = text_file.value.path().read_text()
    assert '<nota de prueba>' not in content and 'Señales marcadas' not in content
    assert json.loads(content)['format']=='Alerta Chira cifrado'
    page.locator('#consult-print-button').click()
    assert page.evaluate('window.printRequested')
    page.emulate_media(media='print')
    expect(page.locator('#consult-print-sheet')).to_be_visible()
    expect(page.locator('#consult-print-sheet')).to_contain_text('Fiebre')
    page.emulate_media(media='screen')
    page.locator('#consult-dialog').get_by_role('button',name='Cerrar').click()
    expect(preview).to_be_empty()

    link.click()
    expect(page).to_have_url(re.compile(r'/salud\.html\?distrito=Bellavista#lugares$'))
    expect(page.locator('#health-district')).to_have_value('200602')
    assert page.evaluate('window.locationRequests')==0
    expect(page.locator('.health-card')).to_have_count(1)
    expect(page.locator('.health-card')).to_contain_text('Centro de Salud Bellavista')
    expect(page.locator('.health-card')).to_contain_text('24 horas')
    expect(page.locator('.health-card a[href="tel:+5173318777"]')).to_have_count(1)
    expect(page.locator('.health-card a[href*="google.com/maps/dir"]')).to_have_count(1)
    page.select_option('#place-service','emergencies')
    expect(page.locator('.health-card')).to_have_count(0)
    page.select_option('#health-district','')
    expect(page.locator('.health-card')).to_have_count(1)
    expect(page.locator('.health-card')).to_contain_text('Hospital de Especialidades Sullana III-1')
    page.select_option('#place-service','laboratory')
    expect(page.locator('.health-card')).to_have_count(1)
    page.select_option('#place-service','')
    page.select_option('#health-district','200602')
    page.locator('#place-search').fill('esteban')
    expect(page.locator('.health-card')).to_have_count(1)
    page.locator('#place-search').fill('sin resultados')
    expect(page.locator('.health-card')).to_have_count(0)
    page.locator('#place-search').fill('')

    expect(page.locator('#latest-notice')).to_contain_text('Defensoría')
    expect(page.locator('#notice-list')).not_to_contain_text('Campaña de fumigación')
    page.locator('#follow-district').click()
    expect(page.locator('#follow-status')).to_contain_text('Bellavista')
    page.locator('#show-feed').click()
    feed = context.request.get(page.locator('#feed-url').input_value())
    assert feed.ok and ET.fromstring(feed.body()).tag == 'rss'
    assert 'Campaña de fumigación' not in feed.text()
    page.goto(BASE+'/salud.html#avisos')
    expect(page.locator('#notice-district')).to_have_value('200602')
    expect(page.locator('#follow-district')).to_have_text('Dejar de seguir')
    page.locator('#follow-district').click()
    expect(page.locator('#follow-district')).to_have_text('Seguir en este navegador')
    page.select_option('#series-district','200601')
    expect(page.locator('#weekly-series')).to_contain_text('Corte hasta la SE 44')
    page.get_by_text('Ver datos semanales en tabla',exact=True).click()
    expect(page.locator('#weekly-series tbody tr')).to_have_count(44)
    expect(page.locator('#weekly-series tbody tr').last.locator('td')).to_have_text('174')
    page.select_option('#series-year','2025')
    expect(page.locator('#weekly-series')).to_contain_text('registros')
    page.select_option('#series-disease','leptospirosis')
    expect(page.locator('#weekly-series')).to_contain_text('609')
    expect(page.get_by_role('row',name=re.compile(r'SE 30')).locator('td').first).to_have_text('—')
    page.locator('summary').filter(has_text='corte histórico').click()
    page.select_option('#snapshot-district','200602')
    expect(page.locator('#health-snapshot')).to_contain_text('SE 18 de 2026')
    expect(page.locator('#health-snapshot tbody tr')).to_have_count(1)
    page.select_option('#snapshot-district','200604')
    expect(page.locator('#health-district')).to_have_value('200604')
    expect(page.locator('#health-snapshot tbody tr')).to_contain_text('Lancones')
    expect(page.locator('#health-snapshot tbody tr td').first).to_have_text('—')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('() => !!navigator.serviceWorker.controller')
    page.unroute(BASE+'/',enforce_csp)
    page.unroute(BASE+'/salud.html*',enforce_csp)
    download_pack(page,'directorios')
    go_offline(context,page)
    response=page.reload()
    assert response.from_service_worker
    assert page.evaluate("fetch('./probe-offline').then(() => false, () => true)")
    expect(page.locator('#health-offline')).to_be_visible()
    expect(page.locator('.health-card')).to_contain_text('Centro de Salud Lancones')
    expect(page.locator('#health-card-content')).to_contain_text('Centro de Salud Lancones')
    with page.expect_download() as offline_card:
        page.locator('#download-health-card').click()
    card_text=offline_card.value.path().read_text()
    assert '<a href="tel:106">' in card_text and 'Centro de Salud Lancones' in card_text
    assert 'Centro de Salud Bellavista' not in card_text and '<script' not in card_text
    go_online(context,page)

    page.goto(BASE+'/#seguimiento')
    expect(page.locator('#care-plan-title')).to_be_visible()
    page.locator('#tracker-temp').fill('37.2')
    page.locator('#tracker-form button[type="submit"]').click()
    page.get_by_role('button',name='Preparar ficha para consulta').click()
    expect(page.locator('#consult-preview')).to_contain_text('37,2')
    page.locator('#consult-temperatures').uncheck()
    expect(page.locator('#consult-preview')).not_to_contain_text('37,2')
    page.locator('#consult-note').fill('apunte temporal para consulta')
    page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))")
    expect(page.locator('#consult-dialog')).to_be_hidden()
    expect(page.locator('#consult-preview')).to_be_empty()
    expect(page.locator('#consult-note')).to_have_value('')

    page.locator('#care-instructions').fill('Indicaciones de prueba del establecimiento')
    today=page.evaluate('localISODate()')
    page.locator('#care-visit-date').fill(today)
    page.locator('#care-next-date').fill(today)
    page.get_by_role('button',name='Guardar seguimiento').click()
    expect(page.locator('#care-plan-status')).to_contain_text('Seguimiento guardado')
    assert page.evaluate('(key)=>localStorage.getItem(key)===null && sessionStorage.getItem(key)===null',PLAN_KEY)
    expect(page.locator('.health-timeline')).to_contain_text('Indicaciones de prueba del establecimiento')
    expect(page.locator('.health-timeline')).to_contain_text('37,2')
    expect(page.locator('.health-timeline')).to_contain_text('Próximo control')
    with page.expect_download() as calendar:
        page.locator('#care-calendar').click()
    event=calendar.value.path().read_text()
    assert f"DTSTART;VALUE=DATE:{today.replace('-','')}" in event
    assert 'SUMMARY:Recordatorio' in event and 'Indicaciones de prueba' not in event
    page.evaluate("location.hash='proyecto'")
    with page.expect_download() as standard:
        page.locator('#export-all').click()
    standard_data=json.loads(standard.value.path().read_text())
    assert standard_data['privateIncluded'] is False
    assert standard_data['tracker']==[] and 'carePlan' not in standard_data
    page.locator('#export-private').check()
    page.locator('#export-all').click()
    password='clave-de-prueba-654321'
    page.locator('#backup-password').fill(password)
    page.locator('#backup-repeat').fill(password)
    with page.expect_download() as backup:
        page.locator('#backup-submit').click()
    encrypted=backup.value.path().read_text()
    assert 'Indicaciones de prueba' not in encrypted
    assert json.loads(encrypted)['format']=='Alerta Chira cifrado'
    page.reload()
    page.evaluate("location.hash='seguimiento'")
    expect(page.locator('#care-instructions')).to_have_value('')

    page.evaluate("location.hash='proyecto'")
    def upload_backup(key):
        page.locator('#import-all').set_input_files({
            'name':'respaldo.json','mimeType':'application/json','buffer':encrypted.encode()})
        page.locator('#backup-password').fill(key)
        page.locator('#backup-submit').click()
    upload_backup('contraseña-incorrecta')
    expect(page.locator('#toast')).to_contain_text('No se pudo abrir la copia')
    page.once('dialog',lambda dialog:dialog.accept())
    upload_backup(password)
    expect(page.locator('#toast')).to_contain_text('Copia restaurada')
    page.evaluate("location.hash='seguimiento'")
    expect(page.locator('#care-next-date')).to_have_value(today)
    expect(page.locator('#care-instructions')).to_have_value('Indicaciones de prueba del establecimiento')
    page.evaluate("([key,date])=>localStorage.setItem(key,JSON.stringify({nextDate:date,instructions:'Historial anterior'}))",[PLAN_KEY,today])
    fresh=context.new_page()
    fresh.goto(BASE+'/#seguimiento')
    expect(fresh.locator('#care-instructions')).to_have_value('')
    fresh.once('dialog',lambda dialog:dialog.accept())
    fresh.locator('#health-recover').click()
    expect(fresh.locator('#care-instructions')).to_have_value('Historial anterior')
    assert fresh.evaluate('(key)=>localStorage.getItem(key)===null',PLAN_KEY)
    fresh.close()
    assert not errors, errors
    print('PASS atención sin geolocalización, alarma antes de calcular, ficha privada e imprimible, seguimiento y respaldo')
    print('PASS directorio y datos históricos filtrados, dirección en Maps y lectura sin conexión a 320 px')
    print('PASS avisos RSS, cifras 2026, línea de tiempo, calendario y tarjeta sin internet')
