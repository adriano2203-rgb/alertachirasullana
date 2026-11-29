// Required: STAGING_TESTS=YES, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TEST_USER_A_JWT, TEST_USER_B_JWT.
// Uses REAL Auth JWTs for two different identities; never test against production.
const env=process.env;
if(env.STAGING_TESTS!=='YES')throw new Error('Se requieren STAGING_TESTS=YES y un proyecto de staging, no producción');
const url=env.SUPABASE_URL, key=env.SUPABASE_PUBLISHABLE_KEY, a=env.TEST_USER_A_JWT, b=env.TEST_USER_B_JWT;
if(!url||!key||!a||!b||a===b)throw new Error('Configura URL, publishable key y tokens A/B distintos');
const headers=t=>({'apikey':key,...(t?{'Authorization':'Bearer '+t}:{}),'Content-Type':'application/json','Prefer':'return=representation'});
const req=async (method, path, token, body)=>{
 const response=await fetch(url+path,{method,headers:headers(token),body:body?JSON.stringify(body):undefined});
 let json=await response.text();try{json=JSON.parse(json)}catch{}return {code:response.status,body:json};
};
const meA=await req('GET','/auth/v1/user',a),meB=await req('GET','/auth/v1/user',b);
if(meA.code!==200||meB.code!==200||meA.body.id===meB.body.id)throw new Error('Tokens de identidades no verificables');
const owner=meA.body.id;
const local_id='r-audit-'+Date.now();
const row={owner_id:owner,local_id,district:'Sullana',category:'Agua estancada',description:'PRUEBA STAGING - ELIMINAR',latitude:null,longitude:null};
const path='/rest/v1/observaciones_ambientales';
const assert=(ok,info)=>{console.log(ok?'PASS':'FAIL',info);if(!ok)throw Error(info);};
const inserted=await req('POST',path,a,row);
assert(inserted.code===201&&inserted.body?.length===1,'A crea fila pendiente');
const rid=inserted.body[0].id;
try {
 const anon=await req('GET',path+'?id=eq.'+rid+'&select=id',null);
 assert(anon.code===200&&Array.isArray(anon.body)&&anon.body.length===0,'Rol sin sesión no lee fila privada');
 const other=await req('GET',path+'?id=eq.'+rid+'&select=id',b);
 assert(other.code===200&&other.body?.length===0,'B no lee fila de A');
 const update=await req('PATCH',path+'?id=eq.'+rid,a,{estado:'aprobado'});
 assert(update.code===403||update.code===401,'A no puede autoaprobar (sin UPDATE)');
 const deleteB=await req('DELETE',path+'?id=eq.'+rid,b);
 assert(deleteB.body?.length===0,'B no puede borrar fila de A');
 const still=await req('GET',path+'?id=eq.'+rid+'&select=id,estado',a);
 assert(still.body?.length===1&&still.body[0].estado==='pendiente','Fila pendiente se mantiene para A');
 const publicRpc=await req('POST','/rest/v1/rpc/listar_observaciones_aprobadas',null,{});
 assert(publicRpc.code===200&&!publicRpc.body.some(x=>x.id===rid),'Reporte pendiente no aparece públicamente');
} finally {
 const del=await req('DELETE',path+'?id=eq.'+rid,a);
 assert(del.code>=200&&del.code<300,'A pudo solicitar eliminación de prueba');
}
console.log('El ensayo completo de moderación real y publicación A→B debe ejecutarse con una aprobación administrativa real en staging.');
