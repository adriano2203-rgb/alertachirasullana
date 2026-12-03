import {normal,matches} from './open-model.mjs';

export function indexDocuments(documents){
  const map=new Map();
  for(const doc of documents){
    for(const term of new Set(normal([doc.title,doc.topic,...doc.fragments.map(f=>f.text)].join(' ')).match(/[a-z0-9]{3,}/gu)||[])){
      if(!map.has(term))map.set(term,[]);
      map.get(term).push(doc.id);
    }
  }
  return Object.fromEntries([...map].sort(([a],[b])=>a.localeCompare(b)));
}

export function retrievePublic(bundle,query,{district,at=new Date().toISOString().slice(0,10),includeObsolete=false,limit=8}={}){
  const terms=normal(query).match(/[a-z0-9]{3,}/g)||[];
  if(!terms.length)return [];
  const exact=new Set(terms.flatMap(term=>Object.hasOwn(bundle.index,term)?bundle.index[term]:[]));
  return bundle.documents.filter(doc=>(includeObsolete||!doc.validUntil||doc.validUntil>=at)&&
    (!doc.validFrom||doc.validFrom<=at)&&(!district||!doc.district||doc.district===district)&&
    matches(query,[doc.title,doc.topic,...doc.fragments.map(f=>f.text)].join(' ')))
    .sort((a,b)=>Number(exact.has(b.id))-Number(exact.has(a.id))||a.title.localeCompare(b.title,'es'))
    .slice(0,Math.max(1,Math.min(20,limit)))
    .map(doc=>({...doc,obsolete:Boolean(doc.validUntil&&doc.validUntil<at)}));
}
