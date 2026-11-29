(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const fields = byId('plan-tasks');
  const tasks = Array.from(fields.querySelectorAll('input'));
  const counter = byId('plan-count');
  const progress = byId('plan-progress');
  const status = byId('plan-status');
  const copy = byId('plan-import');
  const retry = byId('plan-retry');
  const clear = byId('plan-clear-local');
  const guestKey = 'chira-plan-prevencion';
  const lima = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'});
  const shortDay = new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'long',timeZone:'UTC'});
  const date = day => new Date(day+'T00:00:00Z');
  const dayKey = when => when.toISOString().slice(0,10);
  const addDays = (when,days) => new Date(when.getTime()+days*86400000);
  let week, account = null, version = 0, ready = false;
  let completed = new Set();
  let guestMemory;

  function weekStart() {
    const day = date(lima.format(new Date()));
    return dayKey(addDays(day,-((day.getUTCDay()+6)%7)));
  }

  function guest() {
    if (guestMemory?.week === week) return new Set(guestMemory.tasks);
    try {
      const saved = JSON.parse(localStorage.getItem(guestKey));
      if (saved?.week === week && Array.isArray(saved.tasks)) {
        return new Set(tasks.filter(task=>saved.tasks.includes(task.value)).map(task=>task.value));
      }
    } catch {}
    return new Set();
  }

  function tell(message,error=false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function render() {
    let count = 0;
    for (const task of tasks) {
      task.checked = completed.has(task.value);
      if (task.checked) count++;
    }
    counter.textContent = count+' de '+tasks.length+' hechas';
    progress.value = count;
    counter.hidden = progress.hidden = !ready;
    fields.disabled = !ready;
    const local = guest();
    copy.hidden = !ready || !account || !tasks.some(task => local.has(task.value) && !task.checked);
    clear.hidden = account !== null || !ready || count === 0;
  }

  async function load() {
    const request = ++version;
    ready = false;
    completed = new Set();
    retry.hidden = true;
    render();
    if (!account) {
      completed = guest();
      ready = true;
      tell('El avance se guarda en este navegador.');
      render();
      return;
    }
    tell('Consultando tu avance…');
    try {
      const items = await account.load(week);
      if (version !== request) return;
      completed = new Set(items);
      ready = true;
      tell('El avance se guarda en tu cuenta.');
    } catch {
      if (version !== request) return;
      tell('No se pudo consultar tu avance. Revisa la conexión y vuelve a intentarlo.',true);
      retry.hidden = false;
    }
    if (version === request) render();
  }

  function refreshWeek() {
    const next = weekStart();
    if (next === week) return false;
    week = next;
    byId('plan-week').textContent = shortDay.format(date(week))+' al '+shortDay.format(addDays(date(week),6));
    void load();
    return true;
  }

  fields.addEventListener('change',async event => {
    const task = event.target;
    if (!ready || !tasks.includes(task)) return;
    const marked = task.checked;
    const request = version;
    if (account) {
      task.disabled = true;
      try {
        await account.mark(week,task.value,marked);
      } catch {
        if (version === request) {
          render();
          retry.hidden = false;
          tell('No se pudo confirmar el cambio. Consulta tu avance de nuevo.',true);
        }
        return;
      } finally {
        task.disabled = false;
      }
      if (version !== request) return;
    }
    if (marked) completed.add(task.value);
    else completed.delete(task.value);
    render();
    if (account) {
      tell('Cambio guardado en tu cuenta.');
    } else {
      guestMemory = {week,tasks:[...completed]};
      try {
        localStorage.setItem(guestKey,JSON.stringify(guestMemory));
        guestMemory = null;
        tell('Cambio guardado en este navegador.');
      } catch {
        tell('El navegador no pudo guardar el cambio. Se conserva mientras esta página esté abierta.',true);
      }
    }
  });

  copy.addEventListener('click',async () => {
    if (!account || !ready || tasks.some(task => task.disabled)) return;
    const selected = [...guest()].filter(task => !completed.has(task));
    const request = version;
    copy.disabled = fields.disabled = true;
    try {
      await account.merge(week,selected);
      if (version === request) {
        await load();
        if (ready && account) tell('Tareas sumadas a tu cuenta.');
      }
    } catch {
      if (version === request) {
        fields.disabled = false;
        tell('No se pudieron sumar las tareas. Vuelve a intentarlo.',true);
        retry.hidden = false;
      }
    } finally {
      copy.disabled = false;
    }
  });

  retry.addEventListener('click',() => { if (!refreshWeek()) void load(); });
  clear.addEventListener('click',() => {
    if (account || !window.confirm('¿Borrar las tareas marcadas en este navegador?')) return;
    try {
      localStorage.removeItem(guestKey);
      guestMemory = null;
      void load();
      tell('Borraste el avance de este navegador.');
      tasks[0].focus();
    } catch {
      tell('No se pudo borrar el almacenamiento. Puedes quitar las marcas desde la lista.',true);
    }
  });
  document.addEventListener('visibilitychange',() => {
    if (!document.hidden) refreshWeek();
  });
  window.addEventListener('online',() => { if (account && !ready) void load(); });
  window.addEventListener('storage',event => {
    if (!account && (event.key === guestKey || event.key === null)) void load();
  });

  const calendar = byId('plan-calendar');
  let calendarFile;
  calendar.addEventListener('click',() => {
    if (calendarFile) URL.revokeObjectURL(calendarFile);
    const now = new Date();
    const today = date(lima.format(now));
    let start = addDays(today,(6-today.getUTCDay()+7)%7);
    if (start.getTime()+14*3600000 <= now.getTime()) start = addDays(start,7);
    const saturday = dayKey(start).replaceAll('-','');
    const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g,'');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Alerta Chira//Prevencion//ES','BEGIN:VEVENT',
      'UID:prevencion-semanal@alertachirasullana.netlify.app','DTSTAMP:'+stamp,'DTSTART:'+saturday+'T140000Z',
      'DURATION:PT10M','RRULE:FREQ=WEEKLY;BYDAY=SA','SUMMARY:Revisar el plan de prevención en casa',
      'BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:Revisa tu plan de prevención',
      'END:VALARM','END:VEVENT','END:VCALENDAR',''];
    calendarFile = URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    calendar.href = calendarFile;
  });
  calendar.href = '#plan-calendar';
  calendar.hidden = false;
  progress.max = tasks.length;
  refreshWeek();
  setInterval(refreshWeek,60000);
  window.AlertaChiraPlan = Object.freeze({
    setAccount(next) { account = next; void load(); },
    reload: load,
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
