#!/usr/bin/env python3
"""Bridge behavior with a fake backend; not a Supabase RLS/integration test."""
from playwright.sync_api import sync_playwright
from browser import CHROMIUM
import json
from pathlib import Path
from test_local import launch,route,result
from test_local import RESULTS
FAKE='''(() => {
 const state={identity:false,submitCalls:0,deleteCalls:0,submitted:[],failDelete:false,signedOut:false};
 window.__fakeCloud=state;
 window.AlertaChiraCloud={
  configured:true,ready:()=>true,
  beginIdentity:async()=>{state.identity=true;return true;},
  currentIdentity:async()=>state.identity?{user:{id:'u1'}}:null,
  submit:async(r)=>{
   if(!r.cloudRequested)throw Error('forbidden');
   state.submitCalls++;
   if(!state.submitted.includes(r.id))state.submitted.push(r.id);
   return {id:'12345678-aaaa-4aaa-bbbb-123456789abc',state:'pendiente'};
  },
  myStatuses:async()=>[],publicReports:async()=>[],
  deleteMine:async(id)=>{state.deleteCalls++;if(state.failDelete)throw Error('remote failed');state.submitted=[];return true;},
  deleteAllMine:async()=>{state.submitted=[];return 1;},
  signOut:async()=>{state.identity=false;state.signedOut=true;}
 };
})()'''

def main():
 with sync_playwright() as pl:
  browser=pl.chromium.launch(headless=True,executable_path=CHROMIUM,args=['--no-sandbox','--disable-dev-shm-usage'])
  p=launch(browser,cloud_override=FAKE);p.on('dialog',lambda d:d.accept())
  route(p,'territorio')
  result('Modo comunidad habilitado en simulación',p.locator('#report-send').is_enabled())
  p.locator('#open-report').click();p.locator('#report-description').fill('No envío');p.locator('#report-form button[type=submit]').click();p.wait_for_timeout(100)
  result('Sin permiso no hay transmisión',p.evaluate('window.__fakeCloud.submitCalls===0'))
  p.locator('#open-report').click();p.locator('#report-description').fill('Enviar autorizado')
  p.locator('#report-send').check();p.locator('#report-form button[type=submit]').click();p.wait_for_timeout(90)
  result('Con consentimiento queda en cola, sin identidad',p.evaluate('window.__fakeCloud.submitCalls===0') and p.locator('#report-list').inner_text().find('En cola')!=-1)
  p.locator('#sync-reports').click();p.wait_for_timeout(120)
  rs=p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))')
  result('Verificación manual luego envío',p.evaluate('window.__fakeCloud.submitCalls===1') and any(r.get('cloudId') for r in rs))
  p.locator('#sync-reports').click();p.wait_for_timeout(70)
  result('Cola no duplica envíos',p.evaluate('window.__fakeCloud.submitCalls===1'))
  # Failed remote deletion keeps record
  p.evaluate('window.__fakeCloud.failDelete=true')
  p.locator('button[data-delete-report]').first.click();p.wait_for_timeout(65)
  rs=p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))')
  result('Borrado remoto fallido conserva dato local',len(rs)==2)
  p.evaluate('window.__fakeCloud.failDelete=false')
  p.locator('button[data-delete-report]').first.click();p.wait_for_timeout(80)
  rs=p.evaluate('JSON.parse(localStorage.getItem("alerta-chira-v2:reports"))')
  result('Borrado remoto exitoso reduce lista local',len(rs)==1 and p.evaluate('window.__fakeCloud.deleteCalls>=2'))
  route(p,'proyecto');p.locator('#delete-all').click();p.wait_for_timeout(60)
  result('Cerrar sesión al borrar todo',p.evaluate('window.__fakeCloud.signedOut===true'))
  result('Borrado global vacía localStorage',p.evaluate('Object.keys(localStorage).filter(x=>x.startsWith("alerta-chira-v2:")).length===0'))
  browser.close()
 total=sum(x['pass'] for x in RESULTS)
 print('TOTAL mock',total,'/',len(RESULTS))
 Path(__file__).with_name('test_cloud_mock_resultados.json').write_text(json.dumps({'passed':total,'total':len(RESULTS),'results':RESULTS,'limitations':'Supabase simulated, not connected'},indent=2,ensure_ascii=False))
 if total!=len(RESULTS):raise SystemExit(1)
if __name__=='__main__':main()
