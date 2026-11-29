(() => {
  'use strict';

  const {districts,table,card,sourceUrl,today} = window.AlertaChiraAvisos;
  const byId = id => document.getElementById(id);
  const section = byId('avisos-admin');
  const form = byId('notice-form');
  const fields = byId('notice-fields');
  const status = byId('notice-admin-status');
  const list = byId('notice-admin-list');
  const review = byId('notice-review');
  const preview = byId('notice-review-content');
  const publish = byId('notice-publish');
  const resetButton = byId('notice-reset');
  const refreshButton = byId('notice-refresh');
  const shortcut = byId('notice-admin-shortcut');
  const names = ['distrito','titulo','resumen','texto_claro','accion','organismo','fuente_url','fecha_fuente','vigente_hasta'];
  let client = null, rows = [], editing = null, selected = null, busy = false;

  for (const [code,name] of districts) form.elements.distrito.add(new Option(name,code));

  function tell(message, error=false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function itemButton(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.disabled = busy;
    button.addEventListener('click',action);
    return button;
  }

  function edit(row=null) {
    form.reset();
    editing = row;
    byId('notice-form-title').textContent = row ? 'Editar borrador' : 'Nuevo borrador';
    resetButton.hidden = !row;
    if (row) {
      for (const name of names) form.elements[name].value = row[name];
    } else {
      form.elements.fecha_fuente.value = today();
    }
  }

  function hideReview() {
    selected = null;
    review.hidden = true;
    preview.replaceChildren();
  }

  function updatePublishControl() {
    const invalid = selected && (selected.vigente_hasta < today() || selected.fecha_fuente > today());
    publish.disabled = busy || !selected || Boolean(invalid);
    byId('notice-review-warning').hidden = !invalid;
  }

  function showReview(row) {
    selected = row;
    const versions = [
      ['Salud hoy en mi distrito',card(row,{level:'h5'})],
      ['Salud fácil',card(row,{plain:true,level:'h5'})],
    ];
    preview.replaceChildren();
    for (const [name, view] of versions) {
      const panel = document.createElement('div');
      const heading = document.createElement('h4');
      heading.textContent = name;
      panel.append(heading,view);
      preview.append(panel);
    }
    review.hidden = false;
    updatePublishControl();
    byId('notice-review-title').focus();
  }

  function renderList() {
    list.replaceChildren();
    for (const row of rows) {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = row.titulo;
      const metadata = document.createElement('p');
      metadata.className = 'muted';
      const label = row.estado === 'publicado'
        ? (row.vigente_hasta < today() ? 'Vencido' : 'Publicado') :
        row.estado === 'retirado' ? 'Retirado' : 'Borrador';
      metadata.textContent = `${districts.get(row.distrito)} · ${label}`;
      const buttons = document.createElement('div');
      buttons.className = 'actions';
      if (row.estado === 'borrador') {
        buttons.append(
          itemButton('Editar',() => { hideReview(); edit(row); form.elements.titulo.focus(); }),
          itemButton('Revisar',() => showReview(row))
        );
      } else if (row.estado === 'publicado') {
        buttons.append(itemButton('Retirar del listado',() => changeStatus(row,'retirado')));
      } else {
        buttons.append(itemButton('Volver a borrador',() => changeStatus(row,'borrador')));
      }
      item.append(title,metadata,buttons);
      list.append(item);
    }
    byId('notice-admin-empty').hidden = rows.length > 0;
  }

  async function reload(db) {
    const result = await db.from(table).select('*').order('actualizado_en',{ascending:false}).limit(100);
    if (result.error) throw result.error;
    if (client !== db) return;
    rows = result.data;
    renderList();
  }

  async function run(task) {
    if (!client || busy) return;
    const db = client;
    busy = fields.disabled = refreshButton.disabled = publish.disabled = true;
    for (const button of list.querySelectorAll('button')) button.disabled = true;
    try {
      await task(db);
    } catch (error) {
      if (client === db) tell(error.message || 'No se pudo completar la acción.',true);
    } finally {
      if (client === db) {
        busy = fields.disabled = refreshButton.disabled = false;
        updatePublishControl();
        for (const button of list.querySelectorAll('button')) button.disabled = false;
      }
    }
  }

  async function requireSaved(response, db) {
    if (response.error) throw response.error;
    if (!response.data.length) {
      await reload(db);
      throw new Error('El aviso cambió durante la edición. Vuelve a abrirlo desde la lista.');
    }
    return response.data[0];
  }

  function changeStatus(row, estado) {
    run(async db => {
      const response = await db.from(table).update({estado})
        .eq('id',row.id).eq('estado',row.estado).eq('actualizado_en',row.actualizado_en).select();
      const saved = await requireSaved(response,db);
      if (client !== db) return;
      hideReview();
      await reload(db);
      if (client !== db) return;
      if (estado === 'borrador') {
        edit(saved);
        byId('notice-form-title').focus();
      } else {
        byId('notice-admin-title').focus();
      }
      tell(estado === 'publicado' ? 'Aviso publicado.' : estado === 'retirado' ? 'Aviso retirado.' : 'Aviso devuelto a borrador.');
    });
  }

  form.addEventListener('submit',event => {
    event.preventDefault();
    const values = Object.fromEntries(names.map(name => [name,form.elements[name].value.trim()]));
    if (!sourceUrl(values.fuente_url)) {
      tell('Añade un enlace HTTPS de una entidad de gob.pe.',true);
      form.elements.fuente_url.focus();
      return;
    }
    if (values.vigente_hasta < values.fecha_fuente) {
      tell('La vigencia debe terminar en la fecha de la fuente o después.',true);
      form.elements.vigente_hasta.focus();
      return;
    }
    run(async db => {
      const row = editing;
      const query = row
        ? db.from(table).update(values).eq('id',row.id).eq('estado','borrador').eq('actualizado_en',row.actualizado_en)
        : db.from(table).insert(values);
      const saved = await requireSaved(await query.select(),db);
      if (client !== db) return;
      edit();
      await reload(db);
      if (client !== db) return;
      showReview(saved);
      tell('Borrador guardado. Revisa las dos versiones antes de publicar.');
    });
  });
  form.addEventListener('input',hideReview);
  resetButton.addEventListener('click',() => { hideReview(); edit(); form.elements.titulo.focus(); });
  refreshButton.addEventListener('click',() => run(async db => {
    hideReview();
    await reload(db);
    if (client === db) tell('Lista actualizada.');
  }));
  publish.addEventListener('click',() => { if (selected) changeStatus(selected,'publicado'); });

  function close() {
    client = null;
    busy = fields.disabled = refreshButton.disabled = false;
    rows = [];
    section.hidden = shortcut.hidden = true;
    tell('');
    hideReview();
    edit();
    renderList();
  }

  function open(db) {
    close();
    client = db;
    section.hidden = shortcut.hidden = false;
    if (location.hash === '#avisos-admin') byId('notice-admin-title').focus();
    run(reload);
  }

  window.AlertaChiraAvisosAdmin = Object.freeze({open,close});
})();
