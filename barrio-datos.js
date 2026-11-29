'use strict';

// Fuentes públicas revisadas el 24 de noviembre de 2026 (hora de Perú).
// Las jornadas próximas se agregan solo cuando el organizador publica fecha, lugar y vigencia.
window.ALERTA_CHIRA_BARRIO = {
  reviewedOn: '2026-11-24',
  districts: [
    ['200601','Sullana'], ['200602','Bellavista'], ['200603','Ignacio Escudero'],
    ['200604','Lancones'], ['200605','Marcavelica'], ['200606','Miguel Checa'],
    ['200607','Querecotillo'], ['200608','Salitral']
  ],
  guides: [
    {
      id:'aniego', title:'Mi vivienda se inundó', topic:'Después de un aniego',
      intro:'Antes de limpiar, confirma que sea seguro regresar.',
      steps:[
        'Espera la indicación de las autoridades para volver si la zona fue evacuada. Evita cruzar corrientes o zonas anegadas.',
        'Mantén a niñas y niños lejos del lodo y del agua estancada. Si el agua alcanzó las instalaciones eléctricas, pide una revisión antes de volver a usarlas.',
        'Desecha el agua y los alimentos que estuvieron en contacto con la inundación. Usa agua segura para beber y preparar alimentos.'
      ],
      source:['Presidencia del Consejo de Ministros · Recomendaciones ante inundaciones','https://www.gob.pe/37568'],
      action:['Consultar servicios','servicios']
    },
    {
      id:'criaderos', title:'Encontré agua estancada', topic:'Revisa tu vivienda',
      intro:'Empieza por los objetos que acumulan agua de lluvia.',
      steps:[
        'Haz una revisión semanal de patios, techos y recipientes que puedas alcanzar con seguridad.',
        'Vacía y voltea baldes, botellas y otros objetos en desuso que acumulen agua.',
        'Lava y escobilla los recipientes que sí usas para guardar agua y mantenlos bien tapados.'
      ],
      source:['MINSA · Prevención del dengue en el hogar','https://www.gob.pe/institucion/minsa/noticias/1341720-como-prevenir-en-el-hogar-la-aparicion-del-zancudo-que-transmite-el-dengue'],
      action:['Ver agenda de recojo','agenda']
    },
    {
      id:'agua', title:'Se cortó el agua y debo almacenarla', topic:'Agua segura en casa',
      intro:'Prepara recipientes limpios con tapa y revisa los avisos del prestador.',
      steps:[
        'Almacena agua segura en recipientes limpios y bien cerrados.',
        'Lava y escobilla las paredes del recipiente antes de volver a llenarlo.',
        'Consulta al prestador para confirmar dónde y cuándo se distribuye el agua. Revisa el aviso antes de salir.'
      ],
      source:['MINSA · Almacenamiento seguro de agua y prevención de criaderos','https://www.gob.pe/institucion/minsa/noticias/1301193-minsa-brinda-recomendaciones-para-almacenar-correctamente-el-agua-y-prevenir-criaderos-del-zancudo-transmisor-del-dengue'],
      action:['Consultar servicios de agua','servicios']
    }
  ],
  announcements: [
    {name:'Municipalidad Provincial de Sullana', detail:'Campañas y actividades municipales', url:'https://www.gob.pe/institucion/munisullana/campa%C3%B1as'},
    {name:'Subregión de Salud Luciano Castillo Colonna', detail:'Jornadas de salud y prevención', url:'https://www.gob.pe/institucion/regionpiura-dsrslcc/noticias'},
    {name:'EPS Grau', detail:'Comunicados sobre agua y alcantarillado', url:'https://epsgrau.pe/webpage/desktop/views/comunicados.html'}
  ],
  events: [],
  services: [
    {
      id:'centro-bellavista',district:'200602',category:'salud',name:'Centro de Salud Bellavista',
      address:'Bellavista, provincia de Sullana',note:'Centro de salud I-4. Confirma horarios y servicios antes de acudir.',
      coordinates:[-4.88447,-80.67141],coordinatesSource:'https://www.openstreetmap.org/way/839155670',
      source:['MINSA · Listado de establecimientos de Piura','https://cdn.www.gob.pe/uploads/document/file/7088558/6095444-eess-vacunacion-dengue-piura.pdf']
    },
    {
      id:'municipalidad-sullana',district:'200601',category:'orientacion',name:'Municipalidad Provincial de Sullana',
      address:'Entorno de la Plaza de Armas, Sullana',note:'Consulta a Defensa Civil por lugares habilitados y reportes de emergencia.',
      coordinates:[-4.890568,-80.687832],coordinatesSource:'https://www.openstreetmap.org/way/549390195',
      source:['Municipalidad · Contacto y emergencias','https://www.gob.pe/institucion/munisullana/contacto-y-numeros-de-emergencias']
    },
    {
      id:'municipalidad-salitral',district:'200608',category:'orientacion',name:'Municipalidad Distrital de Salitral',
      address:'Frente a la Plaza de Armas de Salitral',note:'Canal distrital de coordinación y consulta ante emergencias.',
      coordinates:[-4.856807,-80.68085],coordinatesSource:'https://www.openstreetmap.org/way/1032347391',
      source:['Municipalidad · Sedes y contacto','https://www.gob.pe/institucion/munisalitral-sullana/sedes']
    },
    {
      id:'eps-grau',district:null,category:'agua',name:'Comunicados de EPS Grau',
      note:'Canal del prestador. Consulta interrupciones y reposición del servicio. Revisa si el comunicado vigente incluye a tu sector y anuncia distribución por cisterna.',
      source:['EPS Grau · Comunicados','https://epsgrau.pe/webpage/desktop/views/comunicados.html']
    },
    {
      id:'defensa-civil',district:null,category:'albergue',name:'Orientación sobre albergues y puntos de apoyo',
      note:'Consulta los canales de Defensa Civil para confirmar si se habilitó un albergue en tu localidad.',
      source:['Municipalidad de Sullana · Contacto y emergencias','https://www.gob.pe/institucion/munisullana/contacto-y-numeros-de-emergencias']
    },
    {
      id:'linea-salud',district:null,category:'salud',name:'Línea 113 Salud',
      note:'Canal de orientación del Ministerio de Salud.',phone:'113',
      source:['MINSA · Orientación ante inundaciones','https://www.gob.pe/44122-medidas-de-preparacion-en-casos-de-inundacion-por-lluvias-y-huaicos']
    }
  ],
  history: [
    {
      district:null,year:2025, name:'Jornada de salud integral en Cieneguillo',
      type:'Atención comunitaria', organizer:'Subregión de Salud Luciano Castillo Colonna',
      result:'La Subregión informó que la jornada brindó atención a más de 250 vecinos de Cieneguillo.',
      source:['Subregión de Salud · Resultado de la jornada','https://www.gob.pe/institucion/regionpiura-dsrslcc/noticias/1127435-mas-de-250-vecinos-de-cieneguillo-reciben-atencion-medica-gratuita-en-campana-integral']
    },
    {
      district:'200601',year:2023,date:'2023-03-27',name:'Eliminación de criaderos en colegios',
      type:'Recojo de inservibles',organizer:'Municipalidad Provincial de Sullana, Subregión de Salud y UGEL Sullana',
      result:'La Municipalidad reportó la recolección de objetos que podían acumular agua en varias instituciones educativas de la ciudad.',
      source:['Municipalidad · Balance de la campaña','https://www.gob.pe/institucion/munisullana/noticias/736242-exitosa-campana-de-eliminacion-de-criaderos-de-zancudos-en-colegios']
    }
  ]
};
