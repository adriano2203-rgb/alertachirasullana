import { evidenceType } from './contenido.ts';

const origin = Deno.env.get('CHIRA_SITE_ORIGIN') || 'https://alertachirasullana.pages.dev';
const base = Deno.env.get('SUPABASE_URL');
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const incomingKey = Deno.env.get('SUPABASE_ANON_KEY');
const bucket = 'colegios-evidencias';
const maxBytes = 50 * 1024 * 1024;
const filename = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,114}\.(?:jpe?g|png|webp|gif|mp4|webm|pdf|csv|xlsx)$/;

const headers = {
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Headers':'apikey, authorization, content-type, x-evidence-name, x-evidence-size',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'no-store',
  Vary:'Origin',
};

function reply(status: number,code: string) {
  return new Response(JSON.stringify({code}),{status,headers});
}

function rpc(name: string,body: object) {
  return fetch(`${base}/rest/v1/rpc/${name}`,{
    method:'POST',headers:{apikey:service! ,Authorization:`Bearer ${service}`,'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000),
  });
}

async function readFile(request: Request,size: number) {
  if (!request.body) return null;
  const reader=request.body.getReader();
  const bytes=new Uint8Array(size);
  let received=0;
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) return received===size ? bytes : null;
      if (received+value.byteLength>size) {
        await reader.cancel();
        return null;
      }
      bytes.set(value,received);
      received+=value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async request=>{
  if (request.headers.get('origin')!==origin) return reply(403,'origin');
  if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
  if (request.method!=='POST') return reply(405,'method');
  if (!base || !service || !incomingKey) return reply(503,'unavailable');
  const authorization=request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(401,'session');

  const name=request.headers.get('x-evidence-name') || '';
  const size=Number(request.headers.get('x-evidence-size'));
  const contentLength=request.headers.get('content-length');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/octet-stream' || !filename.test(name) || !Number.isInteger(size) || size<1 || size>maxBytes ||
      (contentLength!==null && Number(contentLength)!==size)) return reply(400,'invalid');

  let path:string|null=null;
  let uploading=false;
  let release=true;
  try {
    const authentication=await fetch(base+'/auth/v1/user',{
      headers:{apikey:incomingKey,Authorization:authorization},signal:AbortSignal.timeout(10000),
    });
    if (!authentication.ok) return reply(authentication.status>=500 ? 503 : 401,'session');
    const user=await authentication.json();
    if (typeof user?.id!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(user.id)) {
      return reply(401,'session');
    }
    const reservation=await rpc('colegio_reservar_evidencia',{p_usuario:user.id,p_archivo:name,p_bytes:size});
    if (!reservation.ok) return reply(503,'unavailable');
    const result=await reservation.json();
    if (result==='quota') return reply(429,'quota');
    if (result==='forbidden') return reply(403,'forbidden');
    if (result==='invalid') return reply(400,'invalid');
    if (typeof result!=='string' || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}-[A-Za-z0-9._-]+$/.test(result)) {
      return reply(503,'unavailable');
    }
    path=result;

    const bytes=await readFile(request,size);
    const type=bytes && evidenceType(bytes,name.split('.').at(-1)!);
    if (!bytes || !type) return reply(415,'format');
    uploading=true;
    const upload=await fetch(`${base}/storage/v1/object/${bucket}/${path}`,{
      method:'POST',
      headers:{apikey:service,Authorization:`Bearer ${service}`,'Content-Type':type,
        'Cache-Control':'no-store','x-upsert':'false'},
      body:bytes,signal:AbortSignal.timeout(60000),
    });
    release=upload.ok || (upload.status>=400 && upload.status<500);
    return upload.ok ? reply(201,'uploaded') : reply(503,'unavailable');
  } catch {
    release=!uploading;
    return reply(503,'unavailable');
  } finally {
    if (path && release) await rpc('colegio_liberar_evidencia',{p_ruta:path}).catch(()=>{});
  }
});
