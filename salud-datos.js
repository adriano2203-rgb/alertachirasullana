'use strict';

window.ALERTA_CHIRA_SALUD = {
  reviewedOn: '2026-11-25',
  quickCareReviewedOn: '2026-11-26',
  registry: {
    date: '2026-10-30',
    source: 'https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress/resource/9df4b2de'
  },
  signsSource: 'https://www.gob.pe/41804-que-es-el-dengue-sintomas-y-signos',
  signs: ['Dolor abdominal intenso', 'Vómitos persistentes', 'Sangrado', 'Dificultad para respirar', 'Somnolencia intensa o decaimiento marcado'],
  serviceLabels: {emergencies:'Emergencias', laboratory:'Laboratorio', inpatient:'Internamiento'},
  places: [
    {
      district:'200601', name:'Hospital de Especialidades Sullana III-1', ipress:'00038493', coordinates:[-4.9063948,-80.7254634], address:'Los Médanos, Sullana',
      quickCare:{ipress:'00038493', service:'emergency', source:'https://www.gob.pe/institucion/has/normas-legales/8361369-0647-2026-has'},
      hours:'24 horas', phone:'073 626690', services:['emergencies','laboratory'],
      servicesSource:'https://www.gob.pe/institucion/has/noticias/1424026-delegacion-de-uruguay-visito-el-hospital-de-especialidades-iii-1-de-sullana'
    },
    {district:'200601', name:'Centro de Salud Santa Teresita', ipress:'00002011', coordinates:[-4.90039906,-80.67758452], address:'Calle Pariñas s/n, A. H. Santa Teresita', hours:'24 horas', phone:'945 353 976'},
    {district:'200601', name:'Centro de Salud El Obrero', ipress:'00002014', coordinates:[-4.91041167,-80.68261897], address:'A. H. El Obrero', hours:'07:00 a 19:00', phone:'073 490307'},
    {
      district:'200602', name:'Centro de Salud Bellavista', ipress:'00002001', coordinates:[-4.88467601,-80.67170624], address:'Transversal Luciano Castillo Colonna s/n, A. H. Esteban Pauletich',
      quickCare:{ipress:'00002001', service:'inpatient'},
      hours:'24 horas', phone:'073 318777', services:['inpatient'],
      servicesSource:'https://www.gob.pe/institucion/regionpiura-diresa/normas-legales/7927104-0303-2026-grp-drsp-dedss'
    },
    {district:'200603', name:'Centro de Salud Ignacio Escudero', ipress:'00002042', coordinates:[-4.84724301,-80.87433155], address:'Av. Panamericana Norte s/n', hours:'24 horas', phone:'980 688 014'},
    {district:'200604', name:'Centro de Salud Lancones', ipress:'00002060', coordinates:[-4.64084269,-80.54891913], address:'Calle San Lucas s/n', hours:'08:00 a 20:00', phone:'968 587 386'},
    {district:'200605', name:'Centro de Salud Marcavelica', ipress:'00002032', coordinates:[-4.88225855,-80.70622721], address:'Av. Panamericana Norte s/n', hours:'07:00 a 19:00', phone:'949 602 444'},
    {district:'200606', name:'Centro de Salud Miguel Checa', ipress:'00002019', coordinates:[-4.90109618,-80.81490418], address:'José Olaya, Sojo', hours:'08:00 a 20:00', phone:'986 284 706'},
    {district:'200607', name:'Centro de Salud CLAS Querecotillo', ipress:'00002050', coordinates:[-4.83709696,-80.64590892], address:'Calle Miguel Grau 525', hours:'24 horas', phone:'073 294084', services:['inpatient']},
    {district:'200608', name:'Centro de Salud Salitral', ipress:'00002058', coordinates:[-4.85986553,-80.68317754], address:'Transversal Gálvez con Bolognesi', hours:'08:00 a 20:00', phone:'988 417 084'}
  ],
  notices: [
    {
      id:'defensoria-dengue-2026-11-24', date:'2026-11-24', scope:'Perú', districts:[],
      agency:'Defensoría del Pueblo', type:'Pronunciamiento',
      title:'Defensoría pide reforzar la prevención del dengue',
      summary:'La Defensoría pidió intensificar la prevención y el control del dengue. Piura está entre los departamentos con más casos notificados en el corte citado.',
      action:'Revisa y elimina los criaderos de zancudos en casa.',
      source:'https://www.defensoria.gob.pe/defensoria-del-pueblo-insta-al-minsa-y-a-los-gobiernos-regionales-a-intensificar-la-vacunacion-y-las-acciones-de-prevencion-frente-al-dengue/'
    },
    {
      id:'lcc-dengue-2026-se44', date:'2026-11-11', scope:'Subregión Luciano Castillo Colonna', districts:[],
      agency:'Subregión de Salud Luciano Castillo Colonna', type:'Boletín',
      title:'Dengue en la subregión · Semana 44 de 2026',
      summary:'El boletín presenta datos de vigilancia por distrito hasta la semana epidemiológica 44.',
      action:'Consulta la tabla por distrito y la fecha de corte en el boletín.',
      source:'https://www.gob.pe/institucion/regionpiura-dsrslcc/informes-publicaciones/8818453-sala-situacional-semanal-de-dengue-integral-semana-44-dia-11-de-noviembre-del-2026-oficina-de-epidemiologia'
    },
    {
      id:'minsa-fumigacion-2026-07-02', date:'2026-07-02', scope:'Sullana y Lancones (provincia de Sullana)',
      districts:['200601','200604'], agency:'MINSA', type:'Archivo · campaña',
      title:'Campaña de fumigación anunciada para julio de 2026',
      summary:'El MINSA incluyó sectores de Sullana y Lancones en una campaña de control del zancudo.',
      action:'Consulta anuncios nuevos en la fuente oficial para conocer las próximas campañas.',
      source:'https://www.gob.pe/institucion/minsa/noticias/1414025-piura-fumigaran-mas-de-35-000-viviendas-para-acabar-con-el-zancudo-transmisor-del-dengue-los-distritos-de-sullana-tambogrande-y-lancones'
    },
    {
      id:'diresa-piura-dengue-2026-05-20', date:'2026-05-20', scope:'Región Piura',
      districts:[], agency:'DIRESA Piura', type:'Archivo · alerta regional',
      title:'Alerta regional por incremento de dengue',
      summary:'DIRESA Piura publicó la alerta AER 002-2026 por el incremento de casos de dengue en la región.',
      action:'Consulta la alerta original y los avisos más recientes de DIRESA Piura.',
      source:'https://www.gob.pe/institucion/regionpiura-diresa/informes-publicaciones/8172032-alerta-epidemiologica-regional-incremento-de-casos-de-dengue-y-el-ingreso-del-serotipo-denv-3-en-la-region-piura'
    },
    {
      id:'diresa-piura-leptospirosis-2026-03-27', date:'2026-03-27', scope:'Región Piura',
      districts:[], agency:'DIRESA Piura', type:'Archivo · alerta regional',
      title:'Alerta regional por incremento de leptospirosis',
      summary:'DIRESA Piura publicó una alerta sobre el aumento de casos de leptospirosis en la región.',
      action:'Consulta la alerta original y las orientaciones actuales de la autoridad sanitaria.',
      source:'https://www.gob.pe/institucion/regionpiura-diresa/informes-publicaciones/7939468-alerta-epidemiologica-incremento-de-casos-de-leptospirosis-con-elevada-letalidad-en-la-region-piura'
    }
  ],
  dengueArchiveSource:'https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue',
  surveillance2026: {
    dengue: {
      week:44, date:'2026-11-11',
      source:'https://cdn.www.gob.pe/uploads/document/file/10951154/8818453-sala-situacional-semanal-de-dengue-integral-srslcc-se-44-2026.pdf',
      counts:{
      '200601': [1, 3, 1, 5, 3, 4, 4, 10, 21, 9, 10, 10, 15, 41, 45, 44, 36, 36, 23, 31, 47, 60, 48, 70, 38, 41, 51, 54, 50, 52, 57, 71, 80, 78, 79, 81, 67, 88, 78, 87, 177, 194, 178, 174],
      '200602': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 2, 0, 2, 2, 8, 7, 6, 2, 8, 10, 13, 16, 23, 24, 35, 32, 35, 30, 48, 47, 37, 50, 45, 62, 66, 75, 65],
      '200603': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 0, 3, 0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0, 2, 0, 0, 1, 1, 4, 7, 1, 4, 3, 6, 3, 4, 13, 14, 22, 17, 34],
      '200604': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 2, 5, 2, 1, 2, 3, 1, 1, 6, 1, 0, 2, 2, 5, 4, 7, 5, 3, 4, 4, 3, 2, 7, 2, 12, 6],
      '200605': [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0, 2, 0, 0, 0, 0, 1, 1, 0, 2, 7, 7, 12, 9, 7, 10, 14, 9, 13, 7, 22, 24, 19, 12],
      '200606': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 6, 4, 13, 4, 6, 3, 5, 7, 10, 10, 11, 28, 30, 21],
      '200607': [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 2, 0, 0, 0, 0, 3, 4, 6, 9, 13, 4, 4, 6, 1, 3, 4, 11, 11, 17, 9],
      '200608': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 2, 7, 8, 5, 14, 16, 8, 14],
      }
    },
    leptospirosis: {
      weeks:[
        {week:26,date:'2026-07-16',source:'https://cdn.www.gob.pe/uploads/document/file/10450210/8478366-sala-situacional-srs-lcc-se-26-2026.pdf',totals:[422,35,16,4,17,4,6,3]},
        {week:27,date:'2026-07-23',source:'https://cdn.www.gob.pe/uploads/document/file/10450338/8478471-sala-situacional-srs-lcc-se-27-2026.pdf',totals:[434,35,16,5,16,5,6,3]},
        {week:28,date:'2026-07-30',source:'https://cdn.www.gob.pe/uploads/document/file/10480441/8498827-sala-situacional-srs-lcc-se-28-2026.pdf',totals:[489,37,17,5,17,7,8,2]},
        {week:29,date:'2026-08-06',source:'https://cdn.www.gob.pe/uploads/document/file/10480460/8498839-sala-situacional-srs-lcc-se-29-2026.pdf',totals:[505,41,17,5,17,8,8,2]},
        {week:32,date:'2026-08-26',source:'https://cdn.www.gob.pe/uploads/document/file/10516362/8524546-sala-situacional-srs-lcc-se-32-2026.pdf',totals:[609,53,19,5,20,7,10,4]}
      ]
    }
  },
  snapshot: {
    week:18, year:2026, published:'2026-05-13',
    source:'https://cdn.www.gob.pe/uploads/document/file/9981004/8139681-sala_situacional_se_18.pdf',
    cases: [
      ['200601',391,172], ['200602',34,17], ['200603',25,13], ['200604',null,2],
      ['200605',10,14], ['200606',3,4], ['200607',5,1], ['200608',null,1]
    ]
  }
};
