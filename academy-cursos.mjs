const minsa='https://www.gob.pe/institucion/minsa/noticias/';
const dengue=['MINSA · Cómo prevenir los criaderos en casa',minsa+'1341720-como-prevenir-en-el-hogar-la-aparicion-del-zancudo-que-transmite-el-dengue'];
const lepto=['MINSA · Qué es la leptospirosis','https://www.gob.pe/113355-que-es-la-leptospirosis'];
const signos=['MINSA · Síntomas y signos del dengue','https://www.gob.pe/41804-que-es-el-dengue-sintomas-y-signos'];
const agua=['MINSA · Almacenamiento seguro del agua',minsa+'1301193-minsa-brinda-recomendaciones-para-almacenar-correctamente-el-agua-y-prevenir-criaderos-del-zancudo'];
const residuos=['MINAM · Separación y reciclaje desde casa','https://www.gob.pe/institucion/minam/campa%C3%B1as/106333-recicla-ya-educar-para-reciclar'];
const higiene=['MINSA · Pasos del lavado de manos','https://www.gob.pe/es/30106-7-pasos-del-lavado-de-manos'];
const lluvia=['INDECI · Preparación ante lluvias intensas','https://www.gob.pe/institucion/indeci/campa%C3%B1as/6555-preparados-ante-lluvias-intensas'];
const aniego=['MINSA · Medidas ante inundaciones','https://www.gob.pe/44122-medidas-de-preparacion-en-casos-de-inundacion-por-lluvias-y-huaicos'];
const vigilancia=['CDC Perú · Salas situacionales de dengue','https://www.dge.gob.pe/portalnuevo/sala-de-situacion/'];
const boletines=['Subregión de Salud Luciano Castillo Colonna · Boletines','https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc'];

const question=(prompt,choices,answer,explanation)=>({prompt,choices,answer,explanation});
const lesson=(title,summary,steps,activity)=>({title,summary,steps,activity});

export const courses=[
  {
    id:'dengue',title:'Prevención del dengue',topic:'Salud',art:'shield',tone:'mint',minutes:12,
    intro:'Aprende qué revisar en casa y cómo reducir las picaduras de zancudos.',
    sources:[dengue,signos],
    lessons:[
      lesson('Cómo se transmite el dengue','El dengue se transmite principalmente por la picadura de un zancudo Aedes infectado. Los recipientes con agua pueden servir de criadero cerca de casa.',
        ['Revisa recipientes de uso diario y objetos olvidados en el patio.','Quita el agua acumulada y cubre bien el agua que necesitas guardar.','Mantén la revisión aunque ese día no veas zancudos.'],
        question('Ves una botella destapada con agua de lluvia. ¿Qué haces?', ['Vaciarla y guardarla bajo techo','Dejarla hasta que aparezcan zancudos','Agregarle más agua'],0,'Elimina el agua acumulada y evita que la botella vuelva a llenarse.')),
      lesson('Protege el agua que guardas','Una tapa bien ajustada reduce la entrada del zancudo al depósito. En los recipientes reutilizados también conviene cepillar las paredes al lavarlos.',
        ['Ajusta la tapa y revisa las aberturas pequeñas.','Cepilla las paredes de los recipientes cuando los limpies.','Vacía, voltea o resguarda los objetos que ya no necesitas.'],
        question('¿Una tapa a medio colocar protege el tanque?', ['Sí, si el tanque está a la sombra','Es mejor ajustarla para cerrar las aberturas','Sí, si el agua luce limpia'],1,'Una tapa floja deja espacios por donde puede entrar el zancudo.')),
      lesson('Reduce picaduras y busca orientación','La prevención combina el control de criaderos y la protección personal. Si aparecen signos de alarma, la evaluación corresponde a un establecimiento de salud.',
        ['Usa ropa que cubra brazos y piernas cuando sea posible.','Sigue la etiqueta del repelente. Un adulto debe supervisar su uso en niños.','Busca atención urgente si hay dificultad para respirar, sangrado o dolor abdominal intenso.'],
        question('Una persona con fiebre presenta sangrado. ¿Qué corresponde?', ['Esperar el resultado de un cuestionario','Consultar solo en un grupo de chat','Buscar atención médica urgente'],2,'El sangrado es un signo de alarma y requiere valoración urgente.')),
    ],
    assessment:[
      question('¿Qué acción ayuda a prevenir criaderos en un tanque que sí se usa?', ['Taparlo bien y cepillar sus paredes al limpiarlo','Solamente cambiarlo de lugar','Destaparlo durante el día'],0,'Taparlo y limpiarlo reduce las oportunidades de reproducción.'),
      question('¿Qué combinación reduce el riesgo de picaduras en casa?', ['Tapar depósitos y proteger la piel','Usar un ventilador sin revisar recipientes','Esperar al próximo aviso'],0,'Conviene actuar sobre los criaderos y la exposición a picaduras.'),
      question('¿Cómo interpretarías la ausencia de zancudos visibles hoy?', ['Es razón para suspender la revisión','Conviene seguir comprobando los recipientes','Prueba que el agua está segura para beber'],1,'Los huevos o larvas pueden pasar inadvertidos durante una revisión rápida.'),
    ],
  },
  {
    id:'leptospirosis',title:'Prevención de la leptospirosis',topic:'Salud',art:'boot',tone:'blue',minutes:12,
    intro:'Reconoce situaciones de exposición y decide cómo protegerte tras un aniego.',
    sources:[lepto,aniego],
    lessons:[
      lesson('Agua contaminada y exposición','La bacteria de la leptospirosis puede estar en la orina de animales infectados. El agua o el barro contaminado puede entrar en contacto con la piel lesionada o las mucosas.',
        ['Evita caminar por charcos e inundaciones.','Mantén a los niños y a las mascotas fuera del agua acumulada.','Avísale a una persona adulta si un acceso quedó inundado.'],
        question('El patio tiene agua estancada después de la lluvia. ¿Cuál es la mejor decisión?', ['Dejar que los niños jueguen en el agua','Entrar descalzo un momento','Cerrar el paso y buscar una ruta seca'],2,'Evitar el contacto con agua posiblemente contaminada reduce la exposición.')),
      lesson('Protección en tareas de limpieza','Las personas adultas deben limpiar solo cuando el lugar sea seguro. Si la tarea requiere contacto con agua o barro, usa protección y evita tocarte la cara.',
        ['Usa botas impermeables y guantes cuando la tarea lo requiera.','Cubre heridas con un apósito impermeable.','Lávate las manos con agua segura y jabón al terminar.'],
        question('¿Qué conjunto ayuda durante una limpieza autorizada?', ['Botas, guantes y lavado de manos','Sandalias y una toalla compartida','Solo cambiarte de ropa al final'],0,'El calzado cerrado, los guantes y el lavado limitan el contacto con el agua o el barro.')),
      lesson('Menos roedores y atención oportuna','Guardar alimentos y residuos en recipientes cerrados reduce el acceso de roedores. Si aparece fiebre después de una exposición, informa cuándo y dónde ocurrió al personal de salud.',
        ['Mantén la basura bien cerrada y fuera de áreas de preparación.','Guarda alimentos en recipientes con tapa.','Consulta al centro de salud si aparece fiebre tras contacto con agua de un aniego.'],
        question('Hubo contacto con un aniego y después apareció fiebre. ¿Qué dato conviene contar en el centro de salud?', ['Solo el color del agua','Cuándo y dónde ocurrió el contacto','El número de mensajes que viste en redes'],1,'El antecedente de exposición ayuda al personal de salud a evaluar la situación.')),
    ],
    assessment:[
      question('¿Qué lugar evitarías en el trayecto a casa?', ['Una vereda seca habilitada','Un tramo cubierto por agua acumulada','Un desvío seco indicado por el municipio'],1,'El contacto con agua acumulada puede aumentar la exposición.'),
      question('¿Qué acción limita el acceso de roedores a la basura?', ['Guardar los residuos en recipientes cerrados','Dejar las bolsas abiertas junto a la comida','Mover los residuos a un sitio de tránsito'],0,'El cierre y la recolección regular reducen el acceso a la basura.'),
      question('Después de limpiar barro con guantes, ¿qué haces antes de comer?', ['Secar los guantes en la cocina','Quitarte los guantes y lavarte las manos','Enjuagar solo la ropa'],1,'Los guantes complementan el lavado de manos.'),
    ],
  },
  {
    id:'criaderos',title:'Identificación de criaderos',topic:'Entorno',art:'drops',tone:'amber',minutes:10,
    intro:'Practica una inspección segura para localizar objetos donde podría acumularse agua.',
    sources:[dengue,agua],
    lessons:[
      lesson('Busca agua en sitios pequeños','Los posibles criaderos incluyen chapas, platillos de macetas, botellas, llantas y depósitos destapados. Mira también los espacios que quedan a la sombra.',
        ['Mira el patio y los pasillos desde un punto seguro.','Marca objetos que puedan acumular agua aunque hoy estén secos.','Pide ayuda adulta para mover objetos pesados.'],
        question('¿Qué objeto conviene revisar después de una lluvia?', ['Una botella invertida y seca','El platillo con agua debajo de una maceta','Una mesa seca bajo techo'],1,'El platillo puede retener agua suficiente para convertirse en un criadero.')),
      lesson('Identifica la acción por recipiente','La medida depende del uso del objeto. Los depósitos necesarios se protegen con tapas y limpieza. Los objetos en desuso se vacían y se guardan.',
        ['Si guardas agua, cierra el depósito sin huecos.','Si el objeto es útil pero está vacío, colócalo boca abajo o bajo techo.','Entrega residuos aprovechables al programa municipal correspondiente.'],
        question('Una llanta todavía se usará. ¿Dónde conviene tenerla?', ['Bajo techo, de modo que no junte agua','A la intemperie y apoyada de lado','En un canal de drenaje'],0,'Bajo techo se puede conservar el objeto sin que acumule lluvia.')),
      lesson('Organiza una revisión semanal','Una ruta corta y repetible permite notar lo que cambia. Registra los lugares revisados y las acciones, sin datos personales ni fotos de personas.',
        ['Acuerda una ruta con adultos o docentes.','Anota cuántos objetos se vaciaron, voltearon o taparon.','Vuelve a visitar los lugares después de la lluvia.'],
        question('¿Qué es suficiente para documentar una inspección escolar?', ['Fotografías con los rostros de todos','Nombres y direcciones de vecinos','Totales y lugares generales, sin identificar personas'],2,'La actividad se puede documentar con datos colectivos y sin exponer identidades.')),
    ],
    assessment:[
      question('¿Cuál sería un posible criadero?', ['Una chapa con agua a la sombra','Una botella seca y bien cerrada','Un piso seco sin huecos'],0,'También los objetos pequeños pueden retener agua.'),
      question('¿Cómo proteges una palangana vacía que usarás mañana?', ['Ponerla bajo techo o boca abajo','Dejarla abierta bajo el cielo','Llenarla y dejarla sin tapa'],0,'Protección bajo techo o en posición invertida evita la acumulación.'),
      question('¿Qué acceso requiere asistencia adulta?', ['Un recipiente pequeño a nivel del suelo','Un objeto en un techo resbaladizo','Una ficha de observación en clase'],1,'Las zonas altas o resbaladizas quedan fuera de una inspección escolar.'),
    ],
  },
  {
    id:'residuos',title:'Manejo de residuos sólidos',topic:'Entorno',art:'recycle',tone:'mint',minutes:11,
    intro:'Separa residuos, reduce acumulaciones y reconoce qué puede recibir la recolección local.',
    sources:[residuos,dengue],
    lessons:[
      lesson('Separa desde el lugar donde se generan','Una separación temprana evita mezclar materiales aprovechables con residuos húmedos o peligrosos. El programa municipal define qué recibe y cómo entregarlo.',
        ['Separa los materiales en el lugar donde los descartas.','Mantén papel y cartón de reciclaje secos.','Consulta cómo entregar residuos peligrosos a un punto autorizado.'],
        question('¿Qué harías con un cartón de empaque limpio y seco?', ['Mezclarlo con comida húmeda','Separarlo según el programa local','Dejarlo en la vereda fuera de hora'],1,'Un material limpio y seco puede conservar su valor de reciclaje.')),
      lesson('Protege los puntos de almacenamiento','Los residuos abandonados pueden atraer animales o acumular agua. El cierre del contenedor y el recojo a tiempo protegen el entorno.',
        ['Cierra las bolsas y tapas con firmeza.','Mantén el punto de almacenamiento fuera de áreas de preparación de alimentos.','Entrega los residuos en el horario y lugar indicado.'],
        question('¿Qué reduce el acceso de animales a los residuos?', ['Agregar agua al contenedor','Dejar las tapas abiertas','Cerrar los depósitos y seguir los horarios de recojo'],2,'El cierre y la entrega a tiempo reducen la acumulación y el acceso de animales.')),
      lesson('Participa sin exponerte','Una brigada escolar puede observar y reportar puntos de acumulación de manera segura. Residuos cortantes, químicos o desconocidos requieren gestión adulta autorizada.',
        ['Observa desde un lugar seguro.','Separa únicamente materiales limpios para esta actividad.','Informa a tu docente si encuentras agujas, químicos o vidrio roto.'],
        question('La brigada encuentra un objeto cortopunzante desconocido. ¿Qué hace?', ['Lo deja intacto y avisa a la persona responsable','Lo recoge con una bolsa común','Lo coloca con botellas para reciclar'],0,'Se requiere manejo especializado. Los estudiantes deben apartarse y avisar.')),
    ],
    assessment:[
      question('¿Qué condición favorece la recuperación del papel?', ['Conservarlo limpio y seco','Humedecerlo antes de guardarlo','Mezclarlo con restos de comida'],0,'La humedad y la suciedad pueden impedir el aprovechamiento.'),
      question('¿De dónde obtienes el horario correcto de recojo?', ['De un mensaje antiguo reenviado','De la municipalidad o del operador autorizado','De una estimación de tus compañeros'],1,'El servicio local informa horarios y materiales aceptados.'),
      question('¿Qué es apropiado para una brigada escolar?', ['Tocar residuos desconocidos para clasificarlos','Separar envases limpios con supervisión adulta','Quemar residuos que no se reciclen'],1,'La actividad educativa se limita a materiales seguros y tareas supervisadas.'),
    ],
  },
  {
    id:'higiene',title:'Higiene y salud comunitaria',topic:'Salud',art:'hands',tone:'rose',minutes:10,
    intro:'Convierte el lavado de manos y el manejo seguro del agua en hábitos del equipo.',
    sources:[higiene,agua],
    lessons:[
      lesson('Elige los momentos clave','El lavado de manos con agua segura y jabón ayuda a evitar que los microbios pasen de las manos a los alimentos o a otras personas.',
        ['Lávate antes de preparar o comer alimentos.','Hazlo después de utilizar el baño o tocar residuos.','Vuelve a lavar tus manos después de una actividad de limpieza.'],
        question('Antes de repartir alimentos en clase, ¿qué harías?', ['Lavarte con agua segura y jabón','Sacudirte las manos','Usar una toalla compartida sin lavar'],0,'Antes de manipular alimentos conviene lavarse bien las manos.')),
      lesson('Practica la técnica','Frota palmas, dorsos, espacios entre dedos, pulgares y puntas de los dedos con jabón. Dedica al menos veinte segundos a frotar.',
        ['Moja las manos y aplica jabón.','Frota todas las superficies y entre los dedos.','Enjuaga con agua segura y seca con una toalla limpia.'],
        question('¿Qué parte se suele olvidar al lavarse?', ['La manga de la camisa','El antebrazo sobre la ropa','Los pulgares y espacios entre los dedos'],2,'Estas zonas necesitan frotarse junto con las palmas, dorsos y uñas.')),
      lesson('Organiza un punto de lavado','El hábito es más fácil cuando el equipo sabe dónde lavarse y encuentra agua segura y jabón disponibles.',
        ['Comprueba que haya agua segura y jabón.','Mantén las reservas de agua tapadas.','Avisa a la persona responsable si falta algún insumo.'],
        question('El punto de lavado se queda sin jabón. ¿Qué puedes hacer?', ['Avisar y utilizar otro punto equipado','Suspender el lavado de manos toda la semana','Compartir una toalla como reemplazo'],0,'El equipo puede reponer el jabón y usar mientras tanto otro punto para el lavado.')),
    ],
    assessment:[
      question('¿Cuándo conviene lavarse las manos?', ['Después de usar el baño y antes de comer','Solo al llegar de una excursión','Solo si están visiblemente sucias'],0,'Hay momentos clave aunque en las manos no se vea suciedad.'),
      question('¿Qué señala una técnica completa?', ['Frotar incluso entre los dedos durante al menos veinte segundos','Mojarse rápidamente con agua sin jabón','Frotar solo las palmas'],0,'Frotar todas las superficies con jabón es parte del lavado de manos.'),
      question('¿Cómo guardas el agua para el uso de la comunidad?', ['En un depósito abierto','En un depósito limpio y bien cerrado','Junto a residuos, sin tapa'],1,'Los depósitos tapados ayudan a proteger el agua almacenada.'),
    ],
  },
  {
    id:'lluvias',title:'Prevención ante lluvias e inundaciones',topic:'Entorno',art:'rain',tone:'blue',minutes:13,
    intro:'Organiza una ruta segura, revisa avisos oficiales y toma decisiones antes del aniego.',
    sources:[lluvia,aniego],
    lessons:[
      lesson('Planea antes de la lluvia','Una ruta acordada y un punto de encuentro facilitan la respuesta. Considera quién necesita apoyo para movilizarse y mantén a mano los contactos de emergencia.',
        ['Identifica rutas habilitadas y zonas seguras.','Acuerda un punto de reunión con tu familia o escuela.','Revisa avisos de INDECI, SENAMHI y la municipalidad.'],
        question('¿Cuándo conviene conversar sobre la ruta y el punto de reunión?', ['En cuanto el agua esté entrando','Antes de que ocurra una emergencia','Después de que se interrumpa la comunicación'],1,'Planificar con tiempo permite identificar rutas y apoyos.')),
      lesson('Evita los cruces inundados','El agua en movimiento puede arrastrar personas y vehículos. Su profundidad y la condición del suelo pueden ser difíciles de estimar.',
        ['Evita atravesar ríos crecidos, quebradas o vías inundadas.','Mantente lejos de cables y estructuras inestables.','Sigue las rutas habilitadas por las autoridades.'],
        question('El camino habitual tiene una corriente de agua. ¿Qué opción es segura?', ['Cruzar rápido sin mirar','Entrar detrás de un vehículo','Buscar una ruta habilitada o esperar indicaciones'],2,'Evitar cruces inundados previene accidentes por arrastre, huecos o electricidad.')),
      lesson('Vuelve cuando sea seguro','Tras un aniego, espera las instrucciones de las autoridades. Pide una revisión profesional si hubo contacto con instalaciones eléctricas.',
        ['Verifica las indicaciones antes de ingresar.','Mantén a los estudiantes fuera de zonas dañadas.','Consulta las recomendaciones de salud para agua y alimentos expuestos.'],
        question('¿Qué haces si el agua alcanzó el tablero eléctrico?', ['Mantenerte a distancia y solicitar revisión profesional','Probar el interruptor desde el suelo húmedo','Encender aparatos para comprobar el suministro'],0,'El contacto con instalaciones mojadas puede provocar una descarga.')),
    ],
    assessment:[
      question('¿Qué incluye un plan escolar ante lluvias?', ['Solo un mensaje en un grupo','Ruta habilitada, punto de reunión y personas responsables','Un lugar cercano a la quebrada'],1,'La ruta, el punto de reunión y las funciones definidas ayudan durante la evacuación.'),
      question('¿Qué decisión corresponde cuando una calle quedó inundada?', ['Medir personalmente la profundidad','Cruzar en bicicleta si parece poco profunda','Evitar el cruce y seguir información oficial'],2,'Una calle inundada puede ocultar peligros y cambiar en minutos.'),
      question('¿Cuándo se vuelve a una zona evacuada?', ['Cuando lo indiquen las autoridades responsables','Cuando deje de llover unos minutos','Al recibir una foto del barrio'],0,'El retorno debe seguir las indicaciones de seguridad.'),
    ],
  },
  {
    id:'informacion',title:'Interpretación de información sanitaria',topic:'Datos',art:'chart',tone:'rose',minutes:12,
    intro:'Aprende a verificar cifras, leer tendencias y compartir avisos con contexto.',
    sources:[vigilancia,boletines],
    lessons:[
      lesson('Verifica fuente, fecha y lugar','Antes de compartir una cifra, pregunta quién la publicó, cuándo se actualizó y a qué territorio o población corresponde.',
        ['Abre el informe original del organismo que publica el dato.','Busca fecha de corte, lugar y definición de los casos.','Comparte el enlace y aclara si los datos están sujetos a actualización.'],
        question('Recibes una captura con números de contagios sin fecha. ¿Qué haces?', ['Buscar el boletín original antes de compartir','Compartirla por precaución','Suponer que corresponde a esta semana'],0,'La fecha y la fuente original permiten interpretar el dato en su contexto.')),
      lesson('Compara medidas equivalentes','Un total acumulado y un total semanal describen periodos diferentes. Antes de comparar, revisa también si se usan las mismas definiciones y poblaciones.',
        ['Identifica la unidad y el periodo de cada dato.','Comprueba si se cuentan casos notificados o confirmados.','Distingue un valor de cero de una casilla sin datos.'],
        question('Una tabla semanal tiene una celda vacía. ¿Cómo la describes?', ['Como cero casos confirmados','Como dato no disponible hasta verificar','Como señal de alerta automática'],1,'La ausencia de un valor puede deberse a falta de reporte o de cobertura.')),
      lesson('Comunica sin alarmar','Los resúmenes territoriales describen grupos y periodos. El diagnóstico individual corresponde al personal de salud.',
        ['Nombra el distrito y el periodo cuando compartas una tendencia.','Explica las limitaciones del dato y enlaza el aviso original.','Usa los canales oficiales para recomendaciones y atención.'],
        question('¿Qué acompañaría a un gráfico distrital cuando lo compartes?', ['Una predicción individual','Una frase alarmante sin referencia','La fuente, la fecha de corte y el alcance'],2,'Quien lee el gráfico necesita distinguir de dónde viene, cuándo se midió y a quién describe.')),
    ],
    assessment:[
      question('¿Puedes comparar directamente un acumulado anual con una cifra semanal?', ['Sí, si los colores coinciden','Primero necesitas periodos y definiciones compatibles','Sí, si ambos aparecen en el mismo teléfono'],1,'Las métricas deben describir periodos y definiciones comparables.'),
      question('¿Qué enlace usarías al compartir un aviso de salud?', ['El aviso original y fechado del organismo responsable','Una captura recortada sin enlace','Un mensaje reenviado sin fecha'],0,'El aviso original permite consultar vigencia y contexto.'),
      question('¿Para qué sirve una cifra agregada del distrito?', ['Para confirmar un caso individual','Para calcular un diagnóstico desde casa','Para describir lo reportado en una población y periodo'],2,'Las cifras agregadas sirven para observar tendencias, con las limitaciones de su fuente.'),
    ],
  },
];

export const missions=[
  {id:'patio-seguro',title:'Patio sin agua acumulada',unit:'puntos revisados',art:'drops',tone:'mint',
    description:'Recorre las áreas autorizadas del colegio y revisa los recipientes a nivel del suelo con apoyo docente.',
    plan:['Define un recorrido seguro.','Cuenta los puntos revisados.','Registra las acciones realizadas por el equipo.']},
  {id:'reciclaje',title:'Separación de residuos',unit:'puntos de separación',art:'recycle',tone:'amber',
    description:'Revisa los puntos de separación y prepara señalización para lo que acepta el recojo local.',
    plan:['Comprueba el horario de recojo.','Revisa los puntos señalizados.','Informa sobre materiales peligrosos a un adulto responsable.']},
  {id:'lavado',title:'Puntos de lavado listos',unit:'puntos equipados',art:'hands',tone:'blue',
    description:'Verifica agua segura y jabón en los puntos de lavado habilitados.',
    plan:['Define los puntos a observar.','Comprueba los insumos.','Comunica al equipo las necesidades de reposición.']},
  {id:'plan-lluvia',title:'Ruta segura ante lluvias',unit:'rutas revisadas',art:'rain',tone:'rose',
    description:'Revisa en el aula las rutas autorizadas y ubica el punto de reunión con tu brigada.',
    plan:['Consulta el plan de tu colegio.','Ubica rutas habilitadas.','Acuerden cómo avisar al equipo ante un cambio.']},
];
