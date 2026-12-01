import {account,feed,markPublic,request,stored,wasRead} from './alerts-client.mjs';
import {active,visible,preferences} from './alerts-modelo.mjs';
import {iconButton,row} from './alerts-ui.mjs';
import {element} from './inteligencia-ui.mjs';

export function mountPanel(trigger){
  const dialog=element('dialog',undefined,{className:'alerts-popover'});
  dialog.setAttribute('aria-labelledby','alerts-popover-title');
  const header=element('header',undefined,{className:'alerts-popover-head'});
  const title=element('h2','Notificaciones',{id:'alerts-popover-title'});
  const close=iconButton('close','Cerrar notificaciones');
  close.addEventListener('click',()=>dialog.close());
  header.append(title,close);
  const toolbar=element('div',undefined,{className:'alerts-toolbar'});
  const everyone=element('button','Recientes',{type:'button'});
  const unread=element('button','Sin leer',{type:'button'});
  const history=element('a','Ver historial',{href:'./alerts.html'});
  const settings=element('a','Preferencias',{href:'./alerts.html#preferencias'});
  const clear=element('button','Marcar como leídas',{type:'button',className:'alerts-text-button'});
  const status=element('p','Consultando publicaciones…',{className:'alerts-status'});
  status.setAttribute('role','status');
  const list=element('ol',undefined,{className:'alerts-list'});
  const footer=element('footer',undefined,{className:'alerts-popover-foot'});
  let options=stored(),events=[],onlyUnread=false,generation=0;
  let loaded=false;
  let current=[];

  function draw({from}={}){
    const selected=visible(events,options,{history:true}).sort((a,b)=>Number(active(b))-Number(active(a)));
    current=selected.filter(item=>!onlyUnread||!wasRead(item)).slice(0,5);
    list.replaceChildren(...current.map(item=>row(item,{compact:true,onRead:mark})));
    everyone.setAttribute('aria-pressed',String(!onlyUnread));
    unread.setAttribute('aria-pressed',String(onlyUnread));
    clear.hidden=!current.some(item=>!wasRead(item));
    status.textContent=loaded?(current.length?'':onlyUnread?'Estás al día.':'Todavía no hay publicaciones para tus filtros.'):'Consultando publicaciones…';
    const hasUnread=selected.some(item=>active(item)&&!wasRead(item));
    trigger.toggleAttribute('data-unread',hasUnread);
    trigger.setAttribute('aria-description',hasUnread?'Hay publicaciones vigentes sin leer.':'');
    if(from)(list.querySelector('a')||unread).focus();
  }

  async function mark(items,meta={}){
    markPublic(items);
    const privateIds=items.filter(item=>item.category==='report').map(item=>item.id);
    if(privateIds.length){
      try{
        await request('read',{ids:privateIds});
        for(const item of events)if(privateIds.includes(item.id))item.read=true;
      }catch(error){status.textContent=error.message;return;}
    }
    if(!meta.quiet)draw(meta);
  }
  async function refresh(){
    const id=++generation;
    options=stored();
    loaded=false;
    events=events.filter(item=>item.category!=='report');
    draw();
    const publicFeed=feed();
    const accountData=await account();
    const result=await (accountData.data?feed({privateData:accountData.data}):publicFeed);
    if(id!==generation)return;
    if(accountData.data?.preferences)options=preferences(accountData.data.preferences);
    events=result.items;
    loaded=true;
    draw();
    if(result.unavailable&&events.length)status.textContent='Algunas fuentes no están disponibles.';
  }
  everyone.addEventListener('click',()=>{onlyUnread=false;draw();});
  unread.addEventListener('click',()=>{onlyUnread=true;draw();});
  clear.addEventListener('click',()=>void mark(current,{from:clear}));
  toolbar.append(everyone,unread);
  footer.append(history,settings,clear);
  dialog.append(header,toolbar,status,list,footer);
  document.body.append(dialog);
  dialog.addEventListener('click',event=>{if(event.target===dialog){
    const bounds=dialog.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
  }});
  dialog.addEventListener('close',()=>{
    generation++;
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({preventScroll:true});
    events=events.filter(item=>item.category!=='report');
    list.replaceChildren();
  });
  window.addEventListener('online',()=>{if(dialog.open)void refresh();});
  window.addEventListener('chira-alerts-session',()=>{if(dialog.open)void refresh();});
  return pointer=>{
    if(dialog.open)return;
    const bounds=trigger.getBoundingClientRect();
    dialog.style.setProperty('--alerts-right',Math.max(14,innerWidth-bounds.right)+'px');
    dialog.style.setProperty('--alerts-top',bounds.bottom+8+'px');
    dialog.toggleAttribute('data-pointer',pointer);
    trigger.setAttribute('aria-expanded','true');
    dialog.showModal();
    close.focus();
    void refresh();
  };
}
