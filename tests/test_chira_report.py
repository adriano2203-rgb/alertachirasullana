"""Browser coverage against isolated HTTP fixtures. tests/test_chira_report.sql checks real PostgreSQL."""
import base64
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8852'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
ORIGIN = 'https://chirareportfixture.supabase.co'
CODE = 'abcdef01' * 4
REPORT_ID = '01000000-0000-0000-0000-000000000001'
DATE = '2026-11-29T22:00:00Z'
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGNw6cyGIwbiOAD40xOBAMAqwAAAAABJRU5ErkJggg==')
CSP = next(line.strip().split(': ',1)[1] for line in (AXE.parents[2]/'_headers').read_text().splitlines()
           if 'Content-Security-Policy:' in line)

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=CHROMIUM)
    disabled=browser.new_page()
    seen=[]
    disabled.on('request',lambda req:seen.append(req.url))
    disabled.goto(BASE+'/#participacion-comunitaria')
    disabled.get_by_role('link',name='Chira Report',exact=False).press('Enter')
    expect(disabled.get_by_role('heading',name='Chira Report')).to_be_visible()
    expect(disabled.locator('#report-availability')).to_contain_text('desactivado')
    expect(disabled.get_by_role('link',name='Guardar una observación local')).to_be_visible()
    expect(disabled.get_by_role('button',name='Enviar incidencia')).to_be_hidden()
    disabled.get_by_role('link',name='Panel de moderación').click()
    expect(disabled.locator('#staff-status')).to_contain_text('desactivado')
    assert all(url.startswith(BASE) for url in seen)
    disabled.close()
    print('PASS navegación real con piloto y estadísticas apagados por defecto')

    context=browser.new_context(geolocation={'latitude':-4.90371,'longitude':-80.68531},
        permissions=['geolocation'],viewport={'width':320,'height':900},service_workers='block',reduced_motion='reduce')
    context.add_init_script(path=AXE)
    context.add_init_script("""
      window.turnstile={
        render(_target,config){queueMicrotask(()=>config.callback('fixture-captcha-'+config.action));return 1},
        remove(){}
      };
      window.supabase={createClient(){let token=null, account=null, callback;
        return {auth:{
          signInWithPassword({email}){account=email.startsWith('moderador')?'moderator':'entity';token='aal1';return {data:{}}},
          getSession(){return {data:{session:token?{access_token:token+':'+account}:null}}},
          mfa:{
            getAuthenticatorAssuranceLevel(){return {data:{currentLevel:token}}},
            listFactors(){return {data:{totp:[{id:'factor',status:'verified'}],all:[]}}},
            challengeAndVerify(){token='aal2';return {data:{}}},
          },
          onAuthStateChange(handler){callback=handler;},
          signOut(){token=null;callback?.('SIGNED_OUT');return Promise.resolve({error:null})},
        }};
      }};
    """)
    context.route(BASE+'/cloud-config.js',lambda req:req.fulfill(
        body=f"window.ALERTA_CHIRA_SUPABASE={{chiraReportPilotEnabled:true,url:'{ORIGIN}',publishableKey:'test-key',turnstileSiteKey:'site-key-for-tests'}};",
        content_type='application/javascript'))
    context.route(BASE+'/reporte*.html',lambda req:req.fulfill(response=req.fetch(),
        headers={'Content-Security-Policy':CSP,'Content-Type':'text/html'}))
    stored={}
    trail=[]
    attempts=[]
    def api(route):
        body=route.request.post_data_json
        if route.request.method=='OPTIONS':
            route.fulfill(status=204,headers={'Access-Control-Allow-Origin':BASE,
                'Access-Control-Allow-Headers':'apikey, authorization, content-type','Access-Control-Allow-Methods':'POST'})
            return
        action=body['action']
        if action=='status':
            route.fulfill(json={'intake':True,'statistics':True})
        elif action=='statistics':
            route.fulfill(json={'months':[{'month':'2026-09-01','cells':[{'district':200601,'category':'residuos','count':5}]}]})
        elif action=='submit':
            attempts.append(body)
            if len(attempts)==1:
                route.fulfill(status=503,json={'error':'unavailable'})
                return
            stored.update(body)
            trail.append({'status':'recibido','at':DATE})
            route.fulfill(json={'code':CODE,'status':'recibido'})
        elif action=='track':
            assert body['code']==CODE
            route.fulfill(json={'status':trail[-1]['status'],'history':trail,'district':stored['district'],'category':stored['category']})
        else:
            token=route.request.headers.get('authorization','')
            assert token in ('Bearer aal2:moderator','Bearer aal2:entity')
            is_moderator=token.endswith('moderator')
            current=trail[-1]['status']
            if action=='list':
                route.fulfill(json={'moderator':is_moderator,'incidents':[{
                    'id':REPORT_ID,'status':current,'district':stored['district'],'category':stored['category'],
                    'created_at':DATE,'description':stored['description'] if is_moderator else None,
                    'history':trail,'evidence':is_moderator,'assigned':not is_moderator and current!='validado',
                    'can_accept':not is_moderator and current=='validado','candidates':[],
                }]})
            elif action=='photo':
                assert is_moderator
                route.fulfill(json={'image':stored['photo']})
            elif action=='transition':
                assert body['id']==REPORT_ID and body['current']==current
                if body['next'] in ['derivado','en_atencion','solucionado']:
                    assert not is_moderator and body['attested'] and len(body['reference'])>=8
                else:
                    assert is_moderator
                trail.append({'status':body['next'],'at':DATE,'reference':body['reference']})
                route.fulfill(json={'status':body['next']})
            else:
                raise AssertionError(action)
    context.route(ORIGIN+'/functions/v1/chira-report',api)
    context.set_default_timeout(12000)
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(BASE+'/reporte.html')
    expect(page.get_by_role('heading',name='Registrar una incidencia')).to_be_visible()
    expect(page.get_by_role('caption')).to_contain_text('2026-09')
    page.locator('#report-district').select_option('200601')
    page.locator('#report-submit').get_by_label('Tipo de problema').select_option('residuos')
    page.get_by_label('Descripción',exact=True).fill('Se observan residuos acumulados al costado de un canal.')
    page.get_by_role('button',name='Usar mi ubicación').click()
    expect(page.locator('#report-location-status')).to_contain_text('aproximada')
    page.locator('#report-photo').set_input_files({'name':'evidencia.png','mimeType':'image/png','buffer':PNG})
    expect(page.locator('#report-photo-status')).to_contain_text('preparada')
    page.get_by_role('button',name='Enviar incidencia').click()
    expect(page.locator('#report-submit-status')).to_contain_text('No se pudo conectar')
    page.get_by_role('button',name='Enviar incidencia').click()
    expect(page.locator('#receipt-title')).to_be_focused()
    expect(page.locator('#report-code')).to_have_text('abcdef01-abcdef01-abcdef01-abcdef01')
    assert attempts[0]['nonce']==stored['nonce']
    assert stored['grid']==[-245,-4034]
    assert 'latitude' not in stored and 'longitude' not in stored and stored['photo'][:4]=='/9j/'
    assert not page.evaluate("JSON.stringify(localStorage).includes('abcdef01')")
    page.get_by_role('button',name='Consultar estado').click()
    expect(page.locator('#report-timeline h3')).to_have_text('Recibido')
    print('PASS registro, ubicación voluntaria en cuadrícula, foto, reintento, código e historial')

    moderator=context.new_page()
    moderator.on('pageerror',lambda error:errors.append(str(error)))
    def login(window,account):
        window.goto(BASE+'/reporte-admin.html')
        window.get_by_label('Correo').fill(account+'@example.test')
        window.get_by_label('Contraseña').fill('password-only-in-local-test')
        window.get_by_role('button',name='Iniciar sesión').click()
        expect(window.locator('#staff-totp')).to_be_focused()
        window.locator('#staff-totp').fill('123456')
        window.get_by_role('button',name='Verificar código').click()
        expect(window.get_by_role('heading',name='Bandeja de incidencias')).to_be_visible()
    def advance(window,next_state,reference=''):
        window.get_by_label('Nuevo estado').select_option(next_state)
        if next_state in ['derivado','en_atencion','solucionado']:
            window.get_by_label('Referencia o folio de la entidad').fill(reference)
            window.get_by_role('checkbox').check()
        window.get_by_role('button',name='Guardar estado').click()
        expect(window.locator('#staff-status')).to_have_text('Estado actualizado.')
    login(moderator,'moderador')
    moderator.get_by_role('button',name='Ver fotografía privada').click()
    expect(moderator.get_by_alt_text('Fotografía privada de la incidencia')).to_be_visible()
    advance(moderator,'pendiente')
    advance(moderator,'validado')
    assert 'derivado' not in moderator.get_by_label('Nuevo estado').locator('option').evaluate_all('nodes=>nodes.map(x=>x.value)')

    institution=context.new_page()
    institution.on('pageerror',lambda error:errors.append(str(error)))
    login(institution,'entidad')
    advance(institution,'derivado','Folio local de verificación')
    advance(institution,'en_atencion','Folio local de atención')
    advance(institution,'solucionado','Acta local de finalización')
    page.get_by_role('button',name='Consultar estado').click()
    expect(page.locator('#report-timeline h3')).to_have_text('Solucionado')
    expect(page.locator('#report-timeline li')).to_have_count(6)
    expect(page.locator('#report-timeline')).not_to_contain_text(stored['description'])
    for target in [page,institution]:
        assert target.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
        violations=target.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',
          values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
        assert not violations,violations
    assert not errors,errors
    print('PASS 2FA, permisos de moderación, estados institucionales, seguimiento y axe móvil')
    browser.close()
