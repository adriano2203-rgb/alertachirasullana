"""Chira AI browser flows. External model, Turnstile and weather cases are controlled."""
import json
import os
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM, download_pack, go_offline

BASE=sys.argv[1].rstrip('/')
SHOT=os.environ.get('CHIRA_AI_SCREENSHOTS')
ROOT=Path(__file__).resolve().parents[1]
AXE=ROOT/'node_modules/axe-core/axe.min.js'
now=datetime.now(ZoneInfo('America/Lima')).replace(second=0,microsecond=0)
MODEL=now.strftime('%Y-%m-%dT%H:%M')
FUTURE=(now+timedelta(hours=1)).strftime('%Y-%m-%dT%H:00')
FORECAST={'current':{'time':MODEL,'temperature_2m':31,'interval':900,'precipitation':0,'relative_humidity_2m':69},
          'daily':{'time':[now.date().isoformat()],'temperature_2m_max':[32],'temperature_2m_min':[23]},
          'hourly':{'time':[FUTURE],'precipitation':[.4],'temperature_2m':[28],'precipitation_probability':[23]}}
SITE='fixture-widget-site'
KEY='fixture-pilot-authorized-abcdefghijklmn'
BETA={'generative':True,'phase':'pilot','invite':True,'siteKey':SITE,'web':True}
LITE={'generative':False,'phase':'private'}
TURNSTILE='''window.turnstile={render(target,options){
  const b=document.createElement('button');b.type='button';b.textContent='Verificar prueba';
  b.onclick=()=>options.callback('fixture-token');target.append(b);return 'fixture';
},remove(){}};'''
REPLY={'mode':'generative','lead':'Una lección pública describe el control de criaderos.',
       'paragraphs':[{'text':'Revisa los depósitos que pueden acumular agua.','sources':[1]}],
       'evidence':[{'id':'fixture','title':'Guía de prueba','institution':'Chira Academy','kind':'material educativo',
                    'fragment':'Inspecciona los recipientes.','url':'./academy.html#curso/dengue'}]}

def capture(page,name):
    if SHOT:
        path=Path(SHOT)/f'{name}.png'
        path.parent.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=path,animations='disabled')

def ask(page,text):
    field=page.locator('#ai-question')
    field.fill(text)
    field.press('Enter')
    return page.locator('#ai-thread .ai-turn').last

def check_axe(page):
    issues=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}))
            .violations.map(item=>[item.id,item.nodes.map(node=>node.target)])""")
    assert not issues, issues

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROMIUM)
    context=b.new_context(viewport={'width':1366,'height':920},service_workers='block',color_scheme='light')
    page=context.new_page()
    page.add_init_script(path=AXE)
    page.add_init_script("localStorage.setItem('alerta-chira-v2:privacidad','{\"version\":2,\"weather\":true,\"map\":false}');")
    context.route('**/api/ai/status',lambda route:route.fulfill(json=LITE))
    context.route('https://api.open-meteo.com/**',lambda route:route.fulfill(json=FORECAST))
    providers=[]
    context.on('request',lambda req:providers.append(req.url) if req.method=='POST' else None)
    page.goto(BASE+'/chira-ai.html')
    expect(page.get_by_role('heading',name='¿Qué quieres saber sobre Sullana?')).to_be_visible()
    expect(page.locator('#ai-service')).to_have_text('Modo documental')
    for width in [320,390,768,1366,1920]:
        page.set_viewport_size({'width':width,'height':900})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
        if width in (390,1366):
            check_axe(page)
            capture(page,f'bienvenida-{width}')
    page.set_viewport_size({'width':1366,'height':920})
    answer=ask(page,'¿Cómo prevengo el dengue?')
    expect(answer.locator('.ai-sources li').first).to_be_visible()
    expect(answer).to_contain_text('Organización Mundial de la Salud')
    capture(page,'fuentes')
    follow=ask(page,'¿Y un ejemplo?')
    expect(follow.locator('.ai-sources')).to_be_visible()
    capture(page,'conversacion')
    page.locator('#ai-new').click()
    expect(page.locator('#ai-thread')).to_be_hidden()
    expect(page.locator('#ai-question')).to_be_focused()
    answer=ask(page,'¿Está lloviendo en Sullana?')
    expect(answer.locator('table')).to_contain_text('0 mm')
    expect(answer).to_contain_text('requiere un dato de estación')
    expect(page.locator('#ai-district')).to_have_value('200601')
    capture(page,'clima-fixture')
    answer=ask(page,'Casos de dengue en Bellavista')
    expect(answer.locator('table')).to_contain_text('Bellavista')
    answer.get_by_text('Ver gráfico de los registros').click()
    expect(answer.locator('.open-chart svg')).to_be_visible()
    capture(page,'estadistica')
    answer=ask(page,'No puedo respirar')
    expect(answer.get_by_role('link',name='Llamar al 106 · SAMU')).to_be_visible()
    assert not providers,providers
    capture(page,'urgencia')
    check_axe(page)
    assert not page.evaluate("Object.values(localStorage).some(word=>word.includes('prevengo el dengue'))")
    context.close()

    mobile=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,color_scheme='dark',service_workers='block')
    p=mobile.new_page()
    p.add_init_script(path=AXE)
    p.add_init_script(TURNSTILE)
    p.route('**/api/ai/status',lambda route:route.fulfill(json=BETA))
    sent=[]
    def chat(route):
        sent.append(route.request.post_data_json)
        expected=KEY if len(sent)!=4 else 'fixture-outdated-invite-abcdefghijk'
        assert route.request.headers['x-chira-pilot']==expected
        assert route.request.post_data_json['turnstile']=='fixture-token'
        if len(sent)==3:
            assert sent[-1]['web'] is True
            route.fulfill(status=503,json={'code':'captcha-config','requestId':'1909db42-7522-4a74-bdde-dfda86122d3a'})
        elif len(sent)==4:
            route.fulfill(status=403,json={'code':'invite','requestId':'1909db42-7522-4a74-bdde-dfda86122d3a'})
        else:
            accepted=len(sent) in (1,5)
            answer={**REPLY,'kind':'web'} if len(sent)==5 else REPLY
            route.fulfill(json={'answer':answer} if accepted else {'code':'unavailable'},status=200 if accepted else 503)
    p.route('**/api/ai/chat',chat)
    p.goto(BASE+'/chira-ai.html')
    expect(p.locator('#ai-service')).to_have_text('Piloto autorizado')
    p.get_by_text('Opciones',exact=True).click()
    p.locator('#ai-invite').fill(KEY)
    p.locator('#ai-generate').check()
    p.get_by_text('Opciones',exact=True).click()
    a=ask(p,'Prevención del dengue')
    p.get_by_role('button',name='Verificar prueba').click()
    expect(a).to_contain_text('Respuesta asistida')
    a.get_by_role('button',name='Abrir fuente 1').click()
    expect(a.locator('.ai-sources li').first).to_be_focused()
    capture(p,'generacion-fixture-oscuro')
    a=ask(p,'¿Y un ejemplo?')
    p.get_by_role('button',name='Verificar prueba').click()
    expect(a).to_contain_text('Workers AI no respondió')
    expect(a.get_by_role('button',name='Volver a intentar')).to_be_visible()
    assert sent[-1]['history']==['Prevención del dengue']
    capture(p,'error-fixture')
    p.get_by_text('Opciones',exact=True).click()
    p.locator('#ai-web').check()
    p.get_by_text('Opciones',exact=True).click()
    a=ask(p,'¿Quién es el presidente del Perú? Cita una fuente oficial')
    p.get_by_role('button',name='Verificar prueba').click()
    expect(a).to_contain_text('Cloudflare rechazó la clave privada')
    expect(a).to_contain_text('Referencia de la solicitud: 1909db42-7522-4a74-bdde-dfda86122d3a')
    p.get_by_text('Opciones',exact=True).click()
    p.locator('#ai-invite').fill('corta')
    p.get_by_text('Opciones',exact=True).click()
    question='¿Quién es el presidente del Perú? Cita una fuente oficial'
    a=ask(p,question)
    expect(a).to_contain_text('Introduce la invitación completa')
    expect(p.locator('#ai-invite')).to_be_focused()
    expect(p.get_by_role('button',name='Verificar prueba')).to_be_hidden()
    assert len(sent)==3
    p.locator('#ai-invite').fill('fixture-outdated-invite-abcdefghijk')
    a.get_by_role('button',name='Volver a intentar').click()
    p.get_by_role('button',name='Verificar prueba').click()
    expect(a).to_contain_text('Preview no aceptó ese código')
    expect(a).to_contain_text('Referencia de la solicitud: 1909db42-7522-4a74-bdde-dfda86122d3a')
    expect(p.locator('#ai-notice')).to_contain_text('Revisa el código del piloto')
    expect(p.locator('#ai-invite')).to_be_focused()
    expect(p.locator('#ai-invite')).to_have_attribute('aria-invalid','true')
    p.locator('#ai-invite').fill(KEY)
    expect(p.locator('#ai-invite')).not_to_have_attribute('aria-invalid','true')
    a.get_by_role('button',name='Volver a intentar').click()
    p.get_by_role('button',name='Verificar prueba').click()
    expect(a).to_contain_text('Respuesta con fuentes web')
    assert sent[-1]['message']==question
    ask(p,'¿Cómo prevengo el dengue?')
    expect(p.get_by_role('button',name='Verificar prueba')).to_be_visible()
    p.get_by_role('button',name='Detener').click()
    expect(p.get_by_role('button',name='Verificar prueba')).to_be_hidden()
    expect(p.locator('#ai-notice')).to_contain_text('detenida')
    assert not p.evaluate("Object.values(localStorage).some(value=>value.includes('fixture-pilot'))")
    mobile.close()

    offline=b.new_context(viewport={'width':390,'height':844},color_scheme='dark')
    page=offline.new_page()
    page.goto(BASE+'/offline-centro.html')
    page.wait_for_function('() => !!navigator.serviceWorker.controller',timeout=25000)
    download_pack(page,'chira-ai')
    go_offline(offline,page)
    page.goto(BASE+'/chira-ai.html')
    expect(page.locator('#ai-service')).to_have_text('Documental sin conexión')
    answer=ask(page,'¿Cómo prevengo los criaderos de dengue?')
    expect(answer.locator('.ai-sources li').first).to_be_visible()
    capture(page,'documental-sin-red-oscuro')
    b.close()

print('PASS cinco tamaños, axe, modo documental, fuentes locales, clima y estadísticas, piloto controlado, urgencia, cancelación y paquete offline')
