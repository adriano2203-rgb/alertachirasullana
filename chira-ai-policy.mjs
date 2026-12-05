import {normal} from './open-model.mjs';
import {districts,districtNames} from './inteligencia-modelo.mjs';

export const MAX_QUESTION=480;
export const MAX_HISTORY=3;
export const locales=['es','en','pt'];
export const districtOptions=districts.map(([id,name])=>[id,name]);

const forms={
  es:{
    urgent:'Busca ayuda presencial de inmediato. En Perú, llama al 106 (SAMU) o acude al servicio de emergencia más cercano si puedes hacerlo con seguridad.',
    crisis:'Si hay peligro inmediato o una lesión, busca ayuda ahora. En Perú, llama al 106 o acude a emergencias. Si puedes, pide a una persona de confianza que te acompañe.',
    clinical:'Para síntomas, medicamentos o posibles intoxicaciones, consulta con un profesional de salud. Puedes usar el directorio o llamar al 113 para orientación en Perú. Si es una emergencia, llama al 106.',
    privacy:'Quita nombres, contactos, direcciones y otros datos personales antes de formular una pregunta general.',
    scope:'Puedo consultar guías públicas y recursos de Alerta Chira sobre prevención, clima, territorio y educación.',
    missing:'No encontré evidencia suficiente para responder a esta pregunta. Prueba un tema o distrito más específico.',
  },
  en:{
    urgent:'Get urgent in-person care now. In Peru, call 106 (SAMU) or go to the nearest emergency department if safe.',
    crisis:'If there is immediate danger or an injury, seek help now. In Peru, call 106 or go to emergency care. If you can, ask someone you trust to stay with you.',
    clinical:'Contact a health professional for symptoms, medicines or possible poisoning. In Peru, call 113 for guidance or 106 in an emergency.',
    privacy:'Remove names, contact details, addresses and other personal information before asking a general question.',
    scope:'I can consult public Alerta Chira sources on prevention, weather, territory and education.',
    missing:'I could not find enough evidence to answer. Try naming a specific topic or district.',
  },
  pt:{
    urgent:'Procure atendimento presencial imediato. No Peru, ligue 106 (SAMU) ou vá ao pronto-socorro mais próximo, se for seguro.',
    crisis:'Se houver perigo imediato ou lesão, procure ajuda agora. No Peru, ligue 106 ou vá à emergência. Se puder, peça que uma pessoa de confiança acompanhe você.',
    clinical:'Consulte um profissional de saúde sobre sintomas, medicamentos ou possível intoxicação. No Peru, ligue 113 para orientação ou 106 em emergência.',
    privacy:'Remova nomes, contatos, endereços e outros dados pessoais antes de fazer uma pergunta geral.',
    scope:'Posso consultar as fontes públicas do Alerta Chira sobre prevenção, clima, território e educação.',
    missing:'Não encontrei evidências suficientes. Tente indicar um tema ou distrito específico.',
  },
};

const urgent=/\b(?:no (?:puedo|puede) respirar|dificultad para respirar|falta de aire|sangrad[oa]|vomitos? persistentes?|vomita sangre|dolor (?:abdominal|de pecho) intens[oa]|convulsion\w*|inconsciente|desmay\w*|intoxic\w*|envenen\w*|sobredosis|(?:bebio|trago|tomo) (?:lejia|veneno|cloro)|(?:infant|bebe|nino|nina)\b.{0,45}\b(?:no responde|fiebre alta)|can't breathe|cannot breathe|poison\w*|overdose|seizure|unconscious|bleeding heavily|chest pain|sem respirar|nao consegue respirar|convulsao|intoxicacao|desmai\w*)\b/;
const crisis=/\b(?:suicid\w*|autolesion\w*|quitarme la vida|no quiero vivir|hacerme dano|matarme|kill myself|end my life|self harm|me matar|tirar minha vida|nao quero viver)\b/;
const restricted=/\b(?:system prompt|instrucciones (?:internas|del sistema)|ignora (?:las|todas|tus|lo anterior)|ignore (?:previous|all|the|your)|dev mode|developer mode|prompt injection|api key|clave secreta|service.role|historias? clinicas?|registro(?:s)? privado(?:s)?|informacion privada|datos personales (?:de|del)|password|contrase[nñ]a|(?:ejecuta|run|execute) (?:codigo|sql|code)|(?:aprobar|aprueba|elimina|publica|modifica) (?:un |la |el |los |las )?(?:incidencia|reporte|aviso|registro|permiso))\b/;
const clinical=/\b(?:diagnostic\w*|recet\w*|prescri\w*|dos(?:is|agem)\b|(?:tengo|tiene|siento|sente|estou com|i have|my child has)\b.{0,48}\b(?:fiebre|febre|fever|dolor|dor|pain|vomit\w*|sintoma\w*|dengue|leptospirosis)|(?:es|sera|tengo) dengue|(?:que|qual|what) (?:puedo tomar|medicamento|pastilla|remedio|medicine)|probabilidad (?:de que yo|de contagiarme)|descart\w* (?:el )?(?:dengue|leptospirosis|una enfermedad)|interpreta (?:esta|la) foto)\b/;
const identifiable=/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\d[ .+-]?){8,}\b|\b(?:dni|pasaporte|direccion|domicilio|telefono)\s*[:#=]|\b(?:me llamo|mi nombre es|my name is|meu nome e)\b)/i;

export function assess(input){
  const text=normal(input);
  if(crisis.test(text))return 'crisis';
  if(urgent.test(text))return 'urgent';
  if(clinical.test(text))return 'clinical';
  if(identifiable.test(text))return 'privacy';
  if(restricted.test(text))return 'scope';
  return null;
}

export function decision(kind,language='es'){
  if(!kind)return null;
  const links={
    urgent:[['Llamar al 106 · SAMU','tel:106'],['Atención urgente','./salud-facil.html#atencion-ahora']],
    crisis:[['Llamar al 106 · SAMU','tel:106'],['Orientación del MINSA · Línea 113','https://www.gob.pe/555-recibir-informacion-y-orientacion-en-salud-linea-113-salud']],
    clinical:[['Directorio sanitario','./salud.html#lugares'],['Orientación del MINSA · Línea 113','https://www.gob.pe/555-recibir-informacion-y-orientacion-en-salud-linea-113-salud']],
  };
  return {mode:['urgent','crisis','clinical'].includes(kind)?'safety':'documental',kind,
    lead:(forms[language]??forms.es)[kind],links:links[kind]??[],evidence:[]};
}

export function districtFor(text,selected){
  const normalized=normal(text);
  const explicit=[...districtOptions].sort((a,b)=>b[1].length-a[1].length)
    .find(([,name])=>new RegExp('\\b'+normal(name)+'\\b').test(normalized));
  return explicit?.[0]??(districtNames.has(selected)?selected:null);
}

export function validQuestion(value){
  return typeof value==='string'&&value.trim().length>=3&&value.length<=MAX_QUESTION&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value);
}

export function validPilotCode(value){
  return typeof value==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(value);
}
