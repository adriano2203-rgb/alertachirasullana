"""Chira Connect. UI with an isolated Auth/RPC fixture, plus public geography from the build."""
import json
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8875'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
ORG = '00000000-0000-0000-0000-000000000001'
OTHER = '00000000-0000-0000-0000-000000000002'
INCIDENT = '00000000-0000-0000-0000-000000000009'
RECORD = '00000000-0000-0000-0000-000000000010'


def accessible(page, width):
    page.set_viewport_size(dict(width=width,height=850))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
    errors = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        x=>[x.id,x.nodes.map(n=>n.target)])""")
    assert not errors, (width, errors)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(service_workers='block',reduced_motion='reduce')
    context.route('https://*.supabase.co/**', lambda route: route.abort())
    page=context.new_page()
    page.add_init_script(path=AXE)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(BASE+'/#instituciones')
    page.get_by_role('link',name='Chira Connect',exact=False).first.click()
    expect(page.get_by_role('heading',name='Chira Connect')).to_be_visible()
    expect(page.locator('#connect-map-canvas path')).to_have_count(8)
    page.locator('#connect-map-district').select_option('200607')
    expect(page.locator('#connect-map-caption')).to_have_text('Querecotillo')
    expect(page.locator('#connect-map-canvas [data-highlight=current]')).to_have_count(1)
    expect(page.locator('#connect-atlas')).to_have_attribute('href','./atlas.html?distrito=200607')
    for width in (320,390,768,1440):
        accessible(page,width)
    page.get_by_role('combobox',name='Tema').select_option('dark')
    accessible(page,390)
    page.get_by_role('link',name='Consultar acceso').press('Enter')
    expect(page.get_by_role('heading',name='Acceso institucional')).to_be_focused()
    expect(page.locator('#connect-login')).to_be_hidden()
    expect(page.get_by_role('link',name='Ir a Portal de colegios')).to_be_visible()
    expect(page.get_by_role('link',name='Equipo y permisos')).to_be_hidden()
    accessible(page,320)
    assert not errors, errors
    context.close()
    print('PASS acceso público, cartografía real, teclado, temas, anchuras y contraste automatizado')

    context=browser.new_context(service_workers='block',accept_downloads=True,reduced_motion='reduce')
    context.route('**/cloud-config.js',lambda route: route.fulfill(content_type='application/javascript',
        body="window.ALERTA_CHIRA_SUPABASE={chiraConnectEnabled:true};"))
    context.route('**/turnstile.js',lambda route: route.fulfill(content_type='application/javascript',
        body="window.AlertaChiraTurnstile={verify:async()=> 'fixture'};"))
    page=context.new_page()
    page.add_init_script(path=AXE)
    page.add_init_script("""(() => {
      let signed=false, mfa=false, signCallback=()=>{};
      window.supabase={createClient:()=>({
        auth:{signInWithPassword:async()=>{signed=true;return {data:{}};},
          onAuthStateChange:callback=>{signCallback=callback; return {data:{subscription:{}}};},
          signOut:async()=>{signed=false;mfa=false;signCallback('SIGNED_OUT');return {data:{}};},
          mfa:{listFactors:async()=>({data:{totp:[{status:'verified',id:'fixture'}],all:[]}}),
            challengeAndVerify:async()=>{mfa=true;return {data:{}};}}},
        rpc:(action,params)=>({abortSignal:async()=> (await fetch('/connect-test-rpc',{method:'POST',
          body:JSON.stringify({action,params,signed,mfa})})).json()})
      })};
    })();""")
    calls=[]
    records=[]
    incident = dict(id=INCIDENT,district=200601,category='residuos',status='validado',
        updated_at='2026-11-29T18:00:00Z',assigned=False)
    orgs=[dict(id=ORG,name='Organización en prueba',kind='municipal',districts=[200601,200602],active=True),
          dict(id=OTHER,name='Otra organización en prueba',kind='salud',districts=[200602],active=True)]

    def rpc(route):
        call=json.loads(route.request.post_data)
        calls.append(call)
        action=call['action']
        request=call['params']
        if not call['signed']:
            return route.fulfill(json={'error':{'code':'42501'}})
        if action=='chira_connect_context':
            return route.fulfill(json={'data':{'access':'staff','general':False,'organizations':orgs}
                if call['mfa'] else {'access':'mfa'}})
        assert call['mfa']
        other=request['p_org']==OTHER
        if action=='chira_connect_workspace':
            information=dict(role='representante_sanitario' if other else 'representante_municipal',
                districts=[200602] if other else [200601,200602],kinds=['campana','comunicado'] if other else ['intervencion','campana','informe'],
                reportsEnabled=not other, manageDistricts=[],records=[] if other else records,
                incidents=[incident] if not other and request['p_district']!=200602 else [],
                indicators=[] if other else [dict(district=200601,state='derivado',total=1)], team=[],audit=[])
            return route.fulfill(json={'data':information})
        if action=='chira_connect_transition':
            assert request['p_incident']==INCIDENT and request['p_attested'] is True
            incident.update(assigned=True,status=request['p_next'])
            return route.fulfill(json={'data':{'status':incident['status']}})
        if action=='chira_connect_record':
            records.append(dict(id=RECORD,title=request['p_title'],kind=request['p_kind'],summary=request['p_summary'],
                district=request['p_district'],date=request['p_date'],state=request['p_state'],revision=1,
                changed_at=incident['updated_at']))
            return route.fulfill(json={'data':RECORD})
        return route.fulfill(json={'error':{'code':'42501'}})

    page.route('**/connect-test-rpc',rpc)
    page.goto(BASE+'/connect.html#acceso')
    page.locator('#connect-email').fill('operador@ejemplo.invalid')
    page.locator('#connect-password').fill('prueba-no-real')
    page.get_by_role('button',name='Iniciar sesión').click()
    expect(page.locator('#connect-mfa')).to_be_visible()
    assert not any(call['action']=='chira_connect_workspace' for call in calls)
    page.locator('#connect-code').fill('123456')
    page.get_by_role('button',name='Verificar identidad').click()
    expect(page.locator('#connect-overview-title')).to_have_text('Organización en prueba')
    page.get_by_role('link',name='Abrir incidencias').click()
    expect(page.locator('#connect-incidents')).to_contain_text('Residuos acumulados')
    page.get_by_role('button',name='Actualizar').click()
    dialog=page.get_by_role('dialog',name='Actualizar incidencia')
    dialog.get_by_label('Folio o acta institucional').fill('ACTA-2026')
    dialog.get_by_label('Confirmo que el folio').check()
    dialog.get_by_role('button',name='Guardar').click()
    expect(page.locator('#connect-incidents')).to_contain_text('Derivado')
    page.get_by_role('link',name='Agenda e informes').click()
    page.get_by_role('button',name='Nuevo registro').click()
    dialog=page.get_by_role('dialog',name='Nuevo registro')
    dialog.get_by_label('Título').fill('Registro aislado de Playwright')
    dialog.get_by_label('Resumen institucional').fill('Actividad de prueba.')
    dialog.get_by_role('button',name='Guardar').click()
    expect(page.locator('#connect-records')).to_contain_text('Registro aislado de Playwright')
    for width in (320,390,768,1440):
        accessible(page,width)
    page.get_by_role('link',name='Indicadores').click()
    with page.expect_download() as output:
        page.get_by_role('button',name='Descargar CSV').click()
    assert 'Sullana' in Path(output.value.path()).read_text()
    page.locator('#connect-district').select_option('200602')
    expect(page.locator('#connect-map-caption')).to_have_text('Bellavista')
    page.locator('#connect-org').select_option(OTHER)
    expect(page.get_by_role('link',name='Incidencias',exact=True)).to_be_hidden()
    expect(page.locator('#connect-overview-title')).to_have_text('Otra organización en prueba')
    expect(page.locator('body')).not_to_contain_text('Registro aislado de Playwright')
    page.get_by_role('button',name='Cerrar sesión').click()
    expect(page.locator('#connect-login')).to_be_visible()
    expect(page.locator('#connect-scope')).to_be_hidden()
    expect(page.locator('#connect-org option')).to_have_count(0)
    assert not page.evaluate("Object.keys(localStorage).some(x=>x.includes('connect'))")
    context.close()
    print('PASS UI autenticada de prueba, MFA, transiciones, agenda, CSV, cambio de organización y cierre de sesión')
