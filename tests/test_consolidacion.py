"""Regresiones de persistencia, caché y accesibilidad en Chromium real."""
import json
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

ROOT=Path(__file__).resolve().parents[1]
BASE=sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8822'

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=CHROMIUM)
    local=browser.new_context(accept_downloads=True,service_workers='block')
    tabs=[local.new_page(),local.new_page()]
    for page in tabs:
        page.goto(BASE+'/#territorio')
        expect(page.locator('#open-report')).to_be_visible()
    for number,page in enumerate(tabs,1):
        page.locator('#open-report').click()
        page.locator('#report-description').fill(f'Observación de prueba {number}')
    for page in tabs:
        page.locator('#report-form').evaluate('form=>form.requestSubmit()')
    for page in tabs:
        expect(page.locator('#report-dialog')).to_be_hidden()
        expect(page.locator('#report-list .report-item')).to_have_count(2)
    print('PASS dos pestañas conservan las dos observaciones')

    page=tabs[0]
    page.goto(BASE+'/#comunidad')
    page.evaluate("""() => localStorage.setItem('alerta-chira-v2:brigades',JSON.stringify(
        Array.from({length:300},(_,i)=>({id:'fixture-'+i,team:'Equipo de prueba',date:localISODate(),homes:1,containers:1}))))""")
    page.reload()
    page.locator('#brigade-team').fill('Equipo 301 de prueba')
    page.locator('#brigade-homes').fill('1')
    page.locator('#brigade-containers').fill('1')
    page.locator('#brigade-form button[type=submit]').click()
    expect(page.locator('#toast')).to_contain_text('Actividad guardada')
    page.goto(BASE+'/#proyecto')
    page.reload()
    with page.expect_download() as saved:
        page.locator('#export-all').click()
    backup=saved.value.path().read_bytes()
    assert len(json.loads(backup)['brigades'])==301
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#import-all').set_input_files({'name':'prueba.json','mimeType':'application/json','buffer':backup})
    expect(page.locator('#toast')).to_contain_text('Copia restaurada')
    print('PASS exportación y restauración de 301 actividades tras recarga')
    local.close()

    offline=browser.new_context(service_workers='allow')
    page=offline.new_page()
    page.goto(BASE)
    page.wait_for_function('() => !!navigator.serviceWorker.controller')
    info=page.request.get(BASE+'/release.json').json()
    assert info['version']==json.loads((ROOT/'package.json').read_text())['version']
    files=page.evaluate("""async()=>{const current=await caches.open((await caches.keys()).find(k=>k.startsWith('alerta-chira-v')));
      return (await current.keys()).map(entry=>new URL(entry.url).pathname);}""")
    assert not any(path.endswith(('.mp3','cloud-config.js')) for path in files)
    offline.set_offline(True)
    page.goto(BASE+'/salud-facil.html')
    expect(page.locator('main h1')).to_be_visible()
    offline.set_offline(False)
    page.reload()
    page.get_by_role('button',name='Guardar audios para usar sin conexión').click()
    expect(page.get_by_text('Audios disponibles sin conexión.')).to_be_visible()
    offline.set_offline(True)
    response=page.evaluate("""async()=>{const res=await fetch('./assets/salud-facil/alarmas.mp3',{headers:{Range:'bytes=0-127'}});
      return [res.status,(await res.arrayBuffer()).byteLength];}""")
    assert response==[206,128]
    print('PASS núcleo offline, audio por guía, soporte Range y configuración fuera de caché')
    offline.close()

    axe=ROOT/'node_modules/axe-core/axe.min.js'
    for width in (390,1440):
        page=browser.new_page(viewport={'width':width,'height':900},service_workers='block',reduced_motion='reduce')
        page.route('https://*.supabase.co/**',lambda route:route.abort())
        for name in ('inicio','evaluacion','territorio','clima','seguimiento','comunidad','aprender','proyecto'):
            page.goto(BASE+'/#'+name)
            expect(page.locator(f'.view.active[data-view="{name}"]')).to_be_visible()
            if name=='territorio':
                page.locator('#territory-map.leaflet-container').wait_for()
            page.add_script_tag(path=axe)
            issues=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',
                values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
            assert not issues,(width,name,issues)
        page.close()
    print('PASS axe WCAG 2.2 AA, 8 vistas a 390 y 1440 px, estados iniciales')
    browser.close()
