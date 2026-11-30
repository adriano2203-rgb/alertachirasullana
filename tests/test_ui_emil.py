#!/usr/bin/env python3
"""UI stress tests; Chromium DOM mock only (not a production network or physical-device test)."""
from playwright.sync_api import sync_playwright
from browser import CHROMIUM
from pathlib import Path
import json
from test_local import launch,route
RESULTS=[]
def check(title,ok):
    RESULTS.append({'test':title,'pass':bool(ok)});print(('PASS' if ok else 'FAIL'),title,flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=CHROMIUM,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w in (320,360,390,768,1024,1440):
        page=launch(browser,w=w)
        for name in ('inicio','evaluacion','territorio','clima','seguimiento','comunidad','aprender','proyecto'):
            route(page,name)
            check(f'{name} no overflow {w}px',page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'))
        route(page,'evaluacion')
        check(f'focus moves to view heading {w}px',page.evaluate('document.activeElement.matches(".view.active h1, .view.active h2")'))
        check(f'motion tokens defined {w}px',bool(page.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--motion-fast").trim()')))
        page.close()
    mobile=launch(browser,w=390)
    check('tap highlight removed',mobile.evaluate('getComputedStyle(document.documentElement).webkitTapHighlightColor') in ('rgba(0, 0, 0, 0)','transparent'))
    check('dialog not open before request',not mobile.locator('#report-dialog').is_visible())
    route(mobile,'territorio');mobile.locator('#open-report').click()
    check('report dialog opens',mobile.locator('#report-dialog').is_visible())
    mobile.locator('#close-report').click()
    check('focus returns to report open control',mobile.evaluate('document.activeElement?.id === "open-report"'))
    mobile.locator('#report-dialog').wait_for(state='hidden')
    check('dialog closed properly',not mobile.locator('#report-dialog').is_visible())
    route(mobile,'evaluacion')
    mobile.locator('input[data-kind="symptom"][value="fiebre"]').check()
    mobile.locator('input[data-kind="symptom"][value="ocular"]').check()
    mobile.locator('#evaluate-button').click()
    check('percentages preserved', 'dengue' in mobile.locator('#result-panel').inner_text().lower() and '%' in mobile.locator('#result-panel').inner_text())
    mobile.close()
    reduced=launch(browser,w=390)
    reduced.emulate_media(reduced_motion='reduce')
    check('reduced motion disables view animation',reduced.evaluate('getComputedStyle(document.querySelector(".view.active")).animationName')=='none')
    reduced.close()
    # Larger, plausible import data: realistic 160-char descriptions, a large list, diverse names.
    reports=[]
    phrases=['Vecinos reportan una acequia estancada próxima al parque del sector. Revisar también la zona de ingreso y la acequia contigua.',
             'Posible filtración de agua, cercanía a una escuela y recipientes descubiertos en distintos puntos de observación pública.',
             'Señalización no visible en la intersección. Hay acumulación de residuos en la franja peatonal y durante días de lluvia.']
    for n in range(500):
        reports.append({'id':f'emil-{n:04d}', 'date':'2026-11-22','district':'Sullana','type':'Agua estancada',
        'description':(phrases[n%len(phrases)]+' Referencia sin datos personales.')[:160],'lat':None,'lon':None,'geoSource':'distrito','cloudRequested':False,'cloudId':None})
    storage={'alerta-chira-v2:reports':json.dumps(reports,ensure_ascii=False)}
    big=launch(browser,w=320,storage=storage)
    route(big,'territorio')
    check('500 local reports load',len(big.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))'))==500)
    check('500 report view no horizontal overflow',big.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2'))
    check('report search usable',big.locator('#report-search').is_visible())
    big.close()
    browser.close()

out={'passed':sum(x['pass'] for x in RESULTS),'total':len(RESULTS),'cases':RESULTS,
     'limitation':'DOM and mocked localStorage, not a live Netlify or Supabase test, and not physical hardware.'}
Path(__file__).with_name('test_ui_emil_resultados.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print('RESULT',out['passed'],'/',out['total'])
if out['passed']!=out['total']: raise SystemExit(1)
