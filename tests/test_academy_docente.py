"""Exercise teacher workflows and opt-in reconnect in a browser with isolated service fixtures."""
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8876'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(service_workers='block', accept_downloads=True,locale='es-PE',viewport={'width':1280,'height':820})
    context.route('**/cloud-config.js',lambda route: route.fulfill(content_type='text/javascript',
        body="window.ALERTA_CHIRA_SUPABASE={academySchoolEnabled:true,schoolPortalEnabled:true};"))
    context.route('**/turnstile.js',lambda route: route.fulfill(content_type='text/javascript',
        body="window.AlertaChiraTurnstile={verify:async()=> 'fixture'};"))
    page = context.new_page()
    page.add_init_script(path=AXE)
    page.add_init_script("""(() => {
      let signed=false,verified=false;
      const calls=window.schoolCalls=[];
      const missions=[];
      function read(action,data){
        if(!signed)return {error:{code:'42501'}};
        if(action==='academy_teacher_context')return {data:verified?
          {access:'school',id:'school-a',name:'Colegio de prueba'}:{access:'mfa'}};
        if(!verified)return {error:{code:'42501'}};
        if(action==='academy_school_missions')return {data:{missions,recognized:missions.filter(row=>row.reviewed).length}};
        calls.push(data);
        if(data.p_goal>data.p_done&&data.p_reviewed)return {error:{code:'22023'}};
        const i=missions.findIndex(item=>item.id===data.p_id);
        const next={id:'mission-a',mission:data.p_mission,day:data.p_day,
          goal:data.p_goal,done:data.p_done,reviewed:data.p_reviewed,evidence:data.p_evidence,revision:i<0?1:2};
        if(i<0)missions.push(next);
        else missions[i]=next;
        return {data:next.id};
      }
      window.supabase={createClient:()=>({
        auth:{onAuthStateChange:()=>{},signInWithPassword:async()=>{signed=true;return {data:{}};},
          signOut:async()=>{signed=false;verified=false;return {data:{}};},
          mfa:{listFactors:async()=>({data:{totp:[{id:'totp',status:'verified'}],all:[]}}),
            challengeAndVerify:async()=>{verified=true;return {data:{}};}}},
        rpc:(action,data)=>({abortSignal:async()=>read(action,data)}),
        storage:{from:bucket=>({
          list:async path=>bucket==='colegios-evidencias'&&path==='school-a'&&verified?
            {data:[{name:'acta.pdf',metadata:{size:4}}]}:{error:{code:'42501'}},
          download:async path=>path==='school-a/acta.pdf'&&verified?
            {data:new Blob(['acta'])}:{error:{code:'42501'}}
        })}
      })};
    })();""")
    page.goto(BASE+'/academy-docente.html')
    page.get_by_label('Correo institucional').fill('docente@example.invalid')
    page.get_by_label('Contraseña').fill('example-password')
    page.get_by_role('button',name='Iniciar sesión').click()
    expect(page.get_by_label('Código del autenticador')).to_be_focused()
    expect(page.get_by_role('button',name='Programar misión')).to_have_count(0)
    page.get_by_label('Código del autenticador').fill('123456')
    page.get_by_role('button',name='Verificar identidad').click()
    expect(page.get_by_role('heading',name='Colegio de prueba')).to_be_visible()
    page.get_by_role('button',name='Programar misión').click()
    page.get_by_label('Fecha',exact=True).fill('2026-12-10')
    page.get_by_label('Meta en puntos revisados').fill('4')
    page.get_by_label('Total realizado').fill('3')
    page.get_by_label('Evidencia del colegio').select_option('acta.pdf')
    page.get_by_label('Validé la meta alcanzada por el equipo.').check()
    page.get_by_role('button',name='Guardar misión').click()
    expect(page.get_by_text('Revisa la fecha, la meta y el total realizado.')).to_be_visible()
    page.get_by_label('Total realizado').fill('4')
    page.get_by_role('button',name='Guardar misión').click()
    expect(page.get_by_text('Primera meta colectiva')).to_be_visible()
    expect(page.get_by_text('4 de 4 puntos revisados')).to_be_visible()
    page.get_by_label('Filtrar por mes').fill('2026-11')
    expect(page.get_by_text('Sin misiones en este mes.')).to_be_visible()
    page.get_by_label('Filtrar por mes').fill('2026-12')
    page.get_by_role('button',name='Editar').click()
    page.get_by_label('Total realizado').fill('5')
    page.get_by_role('button',name='Guardar misión').click()
    expect(page.get_by_text('5 de 4 puntos revisados')).to_be_visible()
    assert page.evaluate('schoolCalls.at(-1).p_revision')==1
    with page.expect_download() as event:
        page.get_by_role('button',name='Descargar evidencia').click()
    assert event.value.suggested_filename=='acta.pdf'
    for width in (320,390,1280):
        page.set_viewport_size({'width':width,'height':820})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        issues=page.evaluate("""async ()=>(await axe.run({runOnly:{type:'tag',
          values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id)""")
        assert not issues,(width,issues)
    if os.environ.get('ACADEMY_SCREENSHOTS'):
        page.screenshot(path=Path(os.environ['ACADEMY_SCREENSHOTS'])/'04-docente-pruebas.png',full_page=True)
    page.get_by_role('button',name='Cerrar sesión').click()
    expect(page.get_by_text('Sesión cerrada.')).to_be_visible()
    expect(page.get_by_role('heading',name='Colegio de prueba')).to_have_count(0)
    expect(page.get_by_role('button',name='Descargar evidencia')).to_have_count(0)
    print('PASS aula docente aislada: MFA, agenda, edición, metas, evidencia, reconocimiento, accesibilidad y cierre')

    context=browser.new_context(service_workers='block')
    context.route('**/cloud-config.js',lambda route: route.fulfill(content_type='text/javascript',
        body="window.ALERTA_CHIRA_SUPABASE={academySyncEnabled:true};"))
    context.route('**/cuenta-sesion.js',lambda route: route.fulfill(content_type='text/javascript',body="""
      let user='a',signOut;
      const cache={a:{dengue:{mask:7,best:3}},b:{}};
      window.changeAccount=()=>{user='b';signOut('SIGNED_OUT');};
      window.syncCalls=[];
      window.AlertaChiraCuenta={personal:session=>!!session,getClient:async()=>({
        auth:{onAuthStateChange:callback=>{signOut=callback;},getSession:async()=>({data:{session:{user:{id:user}}}})},
        rpc:(action,data)=>({abortSignal:async()=>{
          if(data.p_owner!==user)return {error:{code:'42501'}};
          syncCalls.push(data);
          return {data:{...data.p_progress,...cache[user]}};
        }})
      })};
    """))
    page=context.new_page()
    page.goto(BASE+'/academy.html#progreso')
    expect(page.get_by_text('3 de 3 actividades · Completado')).to_have_count(0)
    page.get_by_role('button',name='Sincronizar con mi cuenta').click()
    expect(page.get_by_text('Progreso sincronizado para la cuenta de esta sesión.')).to_be_visible()
    expect(page.get_by_text('3 de 3 actividades · Completado')).to_be_visible()
    assert page.evaluate("JSON.parse(localStorage.getItem('alerta-chira-v2:academy-progress')||'{}')")=={}
    page.evaluate("Object.defineProperty(navigator,'onLine',{configurable:true,value:false})")
    page.goto(BASE+'/academy.html#leccion/higiene/1')
    page.get_by_role('radio').first.check()
    page.get_by_role('button',name='Comprobar respuesta').click()
    expect(page.get_by_text('Respuesta correcta',exact=True)).to_be_visible()
    assert page.evaluate('syncCalls.length')==1
    page.evaluate("delete navigator.onLine;dispatchEvent(new Event('online'))")
    page.wait_for_function('syncCalls.length===2&&syncCalls[1].p_progress.higiene.mask===1')
    page.evaluate('changeAccount()')
    page.goto(BASE+'/academy.html#progreso')
    page.get_by_role('button',name='Sincronizar con mi cuenta').click()
    expect(page.get_by_text('Progreso sincronizado para la cuenta de esta sesión.')).to_be_visible()
    assert page.evaluate('syncCalls.at(-1).p_owner')=='b'
    assert not page.evaluate('syncCalls.at(-1).p_progress.dengue')
    expect(page.get_by_text('3 de 3 actividades · Completado')).to_have_count(0)
    print('PASS sincronización optativa, reconexión y ausencia de arrastre de avance remoto entre cuentas')
