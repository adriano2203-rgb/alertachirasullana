#!/usr/bin/env python3
"""Chromium DOM + JS tests under about:blank with a localStorage mock.
This is NOT a live HTTPS, Supabase RLS, or native-storage integration test.
"""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright
from browser import CHROMIUM
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*src="[^"]+"[^>]*></script>','',(ROOT/'index.html').read_text(encoding='utf8'))
CSS='\n'.join((ROOT/name).read_text(encoding='utf8') for name in ('styles.css','tema.css','producto.css'))
JS=[(ROOT/n).read_text(encoding='utf8') for n in ('cloud-config.js','turnstile.js','cloud.js','datos-locales.js','respaldo-privado.js','ecosistemas.js','app.js')]
RESULTS=[];ERRORS=[]
def result(name,ok,detail=''):
 RESULTS.append({'name':name,'pass':bool(ok),'detail':detail});print(('PASS' if ok else 'FAIL'),name,detail,flush=True)
def launch(browser,w=1440,storage=None,fail_keys=None,cloud_override=None):
 p=browser.new_page(viewport={'width':w,'height':900},accept_downloads=True)
 p.on('pageerror',lambda e:ERRORS.append(str(e)))
 p.set_content(HTML,wait_until='domcontentloaded');p.add_style_tag(content=CSS)
 p.evaluate('''(input)=>{
  function storageMock(values){
  const db={...values};const fail=input.fail||[];const box={};
  Object.defineProperties(box,{
   getItem:{value:k=>Object.prototype.hasOwnProperty.call(db,k)?db[k]:null},
   setItem:{value:(k,v)=>{if(fail.some(x=>k.endsWith(x)))throw new DOMException('Quota exceeded','QuotaExceededError');db[k]=String(v);Object.defineProperty(box,k,{value:String(v),writable:true,configurable:true,enumerable:true});}},
   removeItem:{value:k=>{delete db[k];delete box[k];}},
   key:{value:i=>Object.keys(db)[i]??null},length:{get:()=>Object.keys(db).length},
   _snapshot:{value:()=>({...db})}
  });
  for(const [k,v] of Object.entries(db))Object.defineProperty(box,k,{value:v,writable:true,configurable:true,enumerable:true});
  return box;
  }
  Object.defineProperty(window,'localStorage',{value:storageMock(input.data||{}),configurable:true});
  Object.defineProperty(window,'sessionStorage',{value:storageMock({}),configurable:true});
 }''',{'data':storage or {},'fail':fail_keys or []})
 for js in JS[:-1]:p.add_script_tag(content=js)
 if cloud_override:p.add_script_tag(content=cloud_override)
 p.add_script_tag(content=JS[-1])
 p.evaluate('document.dispatchEvent(new Event("DOMContentLoaded",{bubbles:true}))')
 p.wait_for_timeout(80)
 return p

def route(page,r):page.evaluate('(r)=>location.hash="#"+r',r);page.wait_for_timeout(55)

def run():
 with sync_playwright() as pl:
  browser=pl.chromium.launch(headless=True,executable_path=CHROMIUM,args=['--no-sandbox','--disable-dev-shm-usage'])
  p=launch(browser)
  result('Cinco espacios y las ocho vistas originales',p.locator('[data-nav]').count()==6 and p.locator('.view').count()==13)
  result('Comunidad apagada de fábrica',p.evaluate('window.AlertaChiraCloud.configured===false'))
  result('Casilla envío deshabilitada',p.locator('#report-send').is_disabled())
  result('Botón sincronizar oculto',not p.locator('#sync-reports').is_visible())
  for w in (320,360,390,768,1024,1440):
   p.set_viewport_size({'width':w,'height':900})
   for r in ('inicio','evaluacion','territorio','clima','seguimiento','comunidad','aprender','proyecto'):
    route(p,r)
    result(f'Layout {w}px {r}',not p.evaluate('document.documentElement.scrollWidth > innerWidth+2'))
  p.set_viewport_size({'width':320,'height':900})
  larger_text=p.add_style_tag(content='.topbar .header-care { font-size:17px; }')
  result('Cabecera a 320 px con texto ampliado',p.evaluate('document.documentElement.scrollWidth === innerWidth'))
  larger_text.evaluate('style => style.remove()')
  p.set_viewport_size({'width':1440,'height':900});route(p,'evaluacion')
  p.locator('input[data-kind="symptom"][value="fiebre"]').check()
  p.locator('input[data-kind="symptom"][value="ocular"]').check()
  p.locator('#evaluate-button').click()
  t=p.locator('#result-panel').inner_text().lower()
  result('Comparación dengue/leptospirosis y porcentajes',all(x in t for x in ('dengue','leptospirosis','%')))
  result('Evaluación no persistida',not any('eval' in k for k in p.evaluate('Object.keys(localStorage)')))
  p.locator('input[data-kind="alarm"][value="sangrado"]').check()
  result('Aviso inmediato ante señales de alarma',p.locator('#eval-live-warning').is_visible())
  route(p,'territorio');p.locator('#open-report').click()
  p.locator('#report-description').fill('<img src=x onerror="window._pwned=1">')
  p.locator('#report-form button[type=submit]').click();p.wait_for_timeout(65)
  rows=p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))')
  result('Guardado local confirmado',len(rows)==1 and '<img' in rows[0]['description'])
  result('Sin consentimiento no se envía',rows[0]['cloudRequested']==False)
  result('No queda formulario abierto tras persistir',not p.locator('#report-dialog').is_visible())
  result('Entrada XSS solo texto',p.locator('#report-list img').count()==0 and not p.evaluate('window._pwned===1'))
  snap=p.evaluate('localStorage._snapshot()');p.close()
  p=launch(browser,storage=snap);route(p,'territorio')
  result('Reportes sobreviven reinicio simulado',p.locator('.report-item').count()==1)
  p.locator('#report-search').fill('no existe este texto')
  result('Búsqueda de reportes',p.locator('.report-item').count()==0)
  p.locator('#report-search').fill('');result('Búsqueda reversible',p.locator('.report-item').count()==1)
  # Restore imported cloudId. Remains unverified, no automatic submission.
  data={'project':'Alerta Chira','version':4,'district':'Sullana','reports':[{'id':'r-abcde','date':'2026-11-20','district':'Sullana','type':'Agua estancada','description':'staging','lat':None,'lon':None,'geoSource':'distrito','cloudRequested':True,'cloudId':'12345678-aaaa-4aaa-bbbb-123456789abc','cloudState':'pendiente'}], 'tracker':[], 'brigades':[], 'prevention':[]}
  p.on('dialog',lambda dlg:dlg.accept())
  p.locator('#import-all').set_input_files({'name':'respaldo.json','mimeType':'application/json','buffer':json.dumps(data).encode('utf8')})
  p.wait_for_timeout(75)
  recs=p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))')
  result('Backup conserva referencia remota',len(recs)==1 and recs[0]['cloudId']==data['reports'][0]['cloudId'])
  result('Referencia restaurada no afirma verificación',recs[0]['cloudState']=='referencia-importada-sin-verificar')
  route(p,'proyecto');p.locator('#delete-all').click();p.wait_for_timeout(45)
  result('Borrado bloqueado si remoto no verificable',len(p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))'))==1)
  # No faux persistence on quota failures.
  bad=launch(browser,w=390,fail_keys=[':reports',':tracker'])
  route(bad,'territorio');bad.locator('#open-report').click();bad.locator('#report-description').fill('No persistente')
  bad.locator('#report-form button[type=submit]').click();bad.wait_for_timeout(55)
  result('Fallo localStorage no cierra formulario',bad.locator('#report-dialog').is_visible())
  result('Fallo localStorage no crea informe visible',bad.locator('#report-list .report-item').count()==0)
  result('Error de persistencia notificado', 'No se guardaron' in bad.locator('#toast').inner_text())
  bad.locator('#close-report').click();route(bad,'seguimiento')
  bad.locator('#tracker-temp').fill('37.1');bad.locator('#tracker-form button[type=submit]').click()
  result('Seguimiento usa memoria aunque el almacenamiento esté lleno',bad.locator('#tracker-entries .entry-row').count()==1 and bad.evaluate('sessionStorage.length===0'))
  # Local deletion when nothing transmitted.
  clean=launch(browser,w=390);clean.on('dialog',lambda dlg:dlg.accept())
  route(clean,'territorio');clean.locator('#open-report').click();clean.locator('#report-description').fill('borrar')
  clean.locator('#report-form button[type=submit]').click();route(clean,'proyecto')
  clean.evaluate("localStorage.setItem('chira-plan-prevencion','{}'); sessionStorage.setItem('alerta-chira-v2:tracker','[]')")
  clean.locator('#delete-all').click();clean.wait_for_timeout(55)
  result('Borrar datos locales sin remoto',not clean.evaluate('Object.keys(localStorage).some(k=>k.startsWith("alerta-chira-v2:"))'))
  result('Borrado incluye plan invitado y seguimiento temporal',clean.evaluate("localStorage.getItem('chira-plan-prevencion')===null && sessionStorage.length===0"))
  result('Sin errores JS en pruebas',not ERRORS, ';'.join(ERRORS[:4]))
  browser.close()

if __name__=='__main__':
 run()
 summary={'passed':sum(x['pass'] for x in RESULTS),'total':len(RESULTS),'results':RESULTS,'limitations':'about:blank and localStorage mock. Not Netlify HTTPS / real Supabase'}
 (Path(__file__).parent/'test_resultados.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
 print('TOTAL',summary['passed'],'/',summary['total'])
 if summary['passed']!=summary['total']:raise SystemExit(1)
