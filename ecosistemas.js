(() => {
  'use strict';

  const groups = [
    {
      id:'ciudadania', title:'Ciudadanía', icon:'heart',
      description:'Ubica atención, revisa señales de alarma y prepara tu seguimiento.',
      intro:'Empieza por lo que necesitas hoy. Puedes buscar atención, orientarte sobre síntomas y organizar tus cuidados.',
      tools:[
        ['Encontrar un establecimiento','Directorio por distrito, horarios publicados y cómo llegar.','./salud.html#lugares','care'],
        ['Evaluación de síntomas','Identifica señales de alarma y consulta orientación educativa.','#evaluacion'],
        ['Mi seguimiento','Anota temperaturas, prepara una ficha para la consulta y exporta una copia cifrada.','#seguimiento'],
        ['Chira Alerts','Consulta publicaciones y elige las notificaciones que quieres seguir.','./alerts.html'],
        ['Mi plan de salud','Organiza las tareas de prevención de tu hogar y guarda tu avance.','./mi-plan.html'],
        ['Cuenta personal','Entra con tu usuario o crea una cuenta para sincronizar tu plan.','./mi-plan.html#mi-cuenta'],
      ],
    },
    {
      id:'inteligencia-territorial', title:'Inteligencia territorial', icon:'map',
      description:'Explora el mapa, el clima y las fuentes de vigilancia de Sullana.',
      intro:'Consulta información por distrito. Los reportes del mapa son observaciones ambientales y las cifras sanitarias se muestran con su fuente y fecha de corte.',
      tools:[
        ['Chira Sentinel','Consulta condiciones ambientales y recomendaciones preventivas explicadas por distrito.','./sentinel.html'],
        ['Chira Atlas','Explora las capas oficiales y el entorno de la provincia en el mapa.','./atlas.html'],
        ['Chira 360','Clima, atención, prevención y avisos en el perfil de tu distrito.','./chira-360.html'],
        ['Chira Open','Explora datos públicos, compara distritos y prepara informes con fuentes.','./open.html'],
        ['Chira Intelligence','Compara los distritos y consulta series epidemiológicas, clima y fuentes ambientales.','./inteligencia.html'],
        ['Mapa del territorio','Busca lugares, selecciona zonas y consulta observaciones en el mapa.','#territorio'],
        ['Clima y prevención','Revisa temperatura, lluvia prevista y consejos de prevención.','#clima'],
        ['Situación sanitaria','Consulta cifras y avisos de salud con fuentes oficiales.','./salud.html#situacion'],
        ['Avisos por distrito','Consulta avisos vigentes y fuentes públicas.','./salud.html#avisos'],
      ],
    },
    {
      id:'participacion-comunitaria', title:'Participación comunitaria', icon:'people',
      description:'Registra observaciones del entorno y organiza acciones en tu barrio.',
      intro:'Documenta lo que ves y organiza la prevención en tu comunidad. Puedes guardar observaciones y actividades en este equipo.',
      tools:[
        ['Chira Report','Registra una incidencia ambiental y consulta su estado con un código privado.','./reporte.html'],
        ['Acción comunitaria','Consulta observaciones revisadas, registra brigadas y prepara un plan familiar.','#comunidad'],
        ['Registrar una observación ambiental','Describe lo que ves en tu distrito y guarda el reporte.','#territorio?accion=reporte'],
        ['Proponer una zona','Ubica una zona en el mapa y consulta la disponibilidad de envío.','#territorio?accion=zona'],
        ['Guía del barrio','Pasos prácticos para cuidarte antes y después de las lluvias.','./barrio.html'],
      ],
    },
    {
      id:'educacion', title:'Educación', icon:'book',
      description:'Aprende sobre dengue y leptospirosis con guías, audios y ejercicios.',
      intro:'Usa materiales de prevención en casa o en el colegio. Puedes leer las guías en español, inglés y portugués.',
      tools:[
        ['Chira Academy','Cursos breves, actividades, evaluaciones y misiones de brigadas.','./academy.html'],
        ['Salud fácil','Guías con audio, lectura adaptable y orientación por chat.','./salud-facil.html','reading'],
        ['Aprende y previene','Consulta medidas de prevención, fuentes y ejercicios para practicar.','#aprender'],
        ['Guías de prevención para el barrio','Escucha las fichas y consulta las recomendaciones ante lluvias.','./barrio.html'],
      ],
    },
    {
      id:'instituciones', title:'Instituciones', icon:'shield',
      description:'Consulta Chira Connect, el portal de colegios, y la metodología de la plataforma.',
      intro:'Encuentra el espacio privado de colegios y la información pública sobre el funcionamiento y los datos de la plataforma.',
      tools:[
        ['Panel docente de Chira Academy','Programa misiones y registra metas colectivas en el espacio del colegio.','./academy-docente.html'],
        ['Chira Connect','Abre el espacio de coordinación institucional por organización y distrito.','./connect.html'],
        ['Moderación de incidencias','Accede a la bandeja de Chira Report con una cuenta autorizada.','./reporte-admin.html'],
        ['Portal de colegios','Accede a las evidencias de tu colegio con tu cuenta institucional.','./colegios.html'],
        ['Administración','Gestiona colegios, evidencias, avisos y moderación según tu rol.','./colegios.html#avisos-admin'],
        ['Acerca del proyecto','Consulta metodología, fuentes, respaldos y controles de datos.','#proyecto'],
        ['Privacidad y cookies','Revisa qué datos se usan y cambia tus preferencias.','./privacidad.html'],
        ['Términos de uso','Consulta las condiciones para ciudadanos y colegios.','./terminos.html'],
      ],
    },
  ];
  const titles=Object.fromEntries(groups.map(group=>[group.id,group.title]));
  const parents={
    evaluacion:'ciudadania',seguimiento:'ciudadania',territorio:'inteligencia-territorial',
    clima:'inteligencia-territorial',comunidad:'participacion-comunitaria',
    aprender:'educacion',proyecto:'instituciones',
  };

  function icon(name,className='ico'){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class',className);
    svg.setAttribute('aria-hidden','true');
    const use=document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#ic-'+name);
    svg.append(use);
    return svg;
  }

  function textElement(tag,value,className){
    const element=document.createElement(tag);
    if(className)element.className=className;
    element.textContent=value;
    return element;
  }

  function link(tool){
    const [title,description,href,kind]=tool;
    const anchor=document.createElement('a');
    anchor.href=href;
    anchor.className='ecosystem-tool';
    const copy=document.createElement('span');
    copy.append(textElement('strong',title),textElement('small',description));
    anchor.append(copy,icon('arrow','ico ecosystem-arrow'));
    if(kind==='care')anchor.dataset.careLink='';
    if(kind==='reading')anchor.dataset.easyLink='';
    return anchor;
  }

  function render(){
    const navigation=document.querySelector('[data-ecosystem-nav]');
    const views=document.querySelector('[data-ecosystem-views]');
    if(!navigation||!views)return;
    const labels={ciudadania:'Salud','inteligencia-territorial':'Territorio','participacion-comunitaria':'Comunidad',educacion:'Educación'};
    const secondary={
      ciudadania:['#seguimiento','./mi-plan.html'],
      'inteligencia-territorial':['#territorio','./sentinel.html','./chira-360.html'],
      'participacion-comunitaria':['#comunidad','#territorio?accion=reporte','./barrio.html'],
      educacion:['#aprender','./salud-facil.html'],
    };
    for(const group of groups){
      if(labels[group.id]){
        const slot=textElement('div',undefined,'chira-nav-item');
        const entry=textElement('a',labels[group.id]);
        entry.href='#'+group.id;
        entry.dataset.nav=group.id;
        const more=textElement('details',undefined,'chira-disclosure');
        const toggle=document.createElement('summary');
        toggle.setAttribute('aria-label','Herramientas de '+labels[group.id]);
        toggle.append(icon('down'));
        const options=textElement('div',undefined,'chira-dropdown');
        for(const [title,,href] of group.tools){
          if(!secondary[group.id].includes(href))continue;
          const shortcut=textElement('a',title);
          shortcut.href=href;
          options.append(shortcut);
        }
        more.append(toggle,options);
        slot.append(entry,more);
        navigation.append(slot);
      }

      const section=document.createElement('section');
      section.className='view ecosystem-view';
      section.dataset.view=group.id;
      section.setAttribute('aria-labelledby',group.id+'-heading');
      const header=document.createElement('header');
      header.className='ecosystem-header page-heading';
      const copy=document.createElement('div');
      const heading=textElement('h1',group.title);
      heading.id=group.id+'-heading';
      copy.append(heading,textElement('p',group.intro));
      header.append(icon(group.icon,'ico ecosystem-heading-icon'),copy);
      const list=textElement('ul',undefined,'ecosystem-tools');
      for(const tool of group.tools){
        const item=document.createElement('li');
        item.append(link(tool));
        list.append(item);
      }
      if(group.id==='educacion'){
        const layout=textElement('div',undefined,'education-workspace');
        const practice=textElement('div',undefined,'education-practice');
        practice.id='education-practice';
        layout.append(list,practice);
        section.append(header,layout);
      }else{
        section.append(header,list);
      }
      views.append(section);
    }
    for(const [route,parent] of Object.entries(parents)){
      const section=document.querySelector(`[data-view="${route}"]`);
      if(!section)continue;
      const back=textElement('a',titles[parent],'ecosystem-return');
      back.href='#'+parent;
      back.prepend(icon('arrow'));
      section.prepend(back);
    }
  }

  const catalogue=[
    ...groups.map(group=>({title:group.title,description:group.description,href:'#'+group.id,group:group.title})),
    ...groups.flatMap(group=>group.tools.map(([title,description,href])=>({title,description,href,group:group.title}))),
    {title:'Atención urgente',description:'Emergencias, signos de alarma y SAMU 106',href:'./salud-facil.html#atencion-ahora',group:'Ciudadanía'},
  ];
  window.AlertaChiraEcosistemas=Object.freeze({titles,parents,render,catalogue});
})();
