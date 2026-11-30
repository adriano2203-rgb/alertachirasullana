import {createChallenge,extractParams,verifySolution} from "npm:altcha-lib@2.10.0/v1";

const SITE_ORIGIN = Deno.env.get('CHIRA_SITE_ORIGIN') || 'https://alertachirasullana.pages.dev';
const ACCOUNT_DOMAIN = "cuentas.alertachira.invalid";
const USERNAME = /^[a-z0-9][a-z0-9_-]{2,23}$/;
const encoder = new TextEncoder();
const MAX_PROOF = 90000;
const HASH = /^[0-9a-f]{64}$/;
const base = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const headers = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "apikey, authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "Vary": "Origin",
};

function reply(status: number, code: string) {
  return new Response(JSON.stringify({ code }), { status, headers });
}

async function fingerprint(clientIp: string) {
  const day = new Date().toISOString().slice(0, 10);
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(serviceKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`registro|${day}|${clientIp}`));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}

function internalPost(path: string, data: object) {
  return fetch(base + path, {
    method: "POST",
    headers: {
      apikey: serviceKey!,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  });
}

async function smallJson(request: Request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(buffer + decoder.decode());
      bytes += value.byteLength;
      if (bytes > 1024) {
        await reader.cancel();
        return null;
      }
      buffer += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async request => {
  if (request.headers.get("origin") !== SITE_ORIGIN) return reply(403, "origin");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, "method");
  if (!base || !serviceKey) return reply(503, "unavailable");

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(415,"invalid");
  }
  const data = await smallJson(request);
  try {
    const network = await fingerprint(request.headers.get("cf-connecting-ip") || "shared");
    const proofKey = serviceKey + ":alerta-chira:registration:v1";
    if (data?.action === "challenge") {
      const challenge = await createChallenge({
        hmacKey:proofKey, maxNumber:MAX_PROOF, expires:new Date(Date.now()+180000),
        params:{use:"personal_signup",network},
      });
      return new Response(JSON.stringify(challenge), {status:200,headers});
    }
    if (typeof data?.usuario !== "string" || typeof data?.password !== "string" || data.accepted !== true) {
      return reply(400,"invalid");
    }
    const usuario = data.usuario.trim().toLowerCase();
    const password = data.password;
    if (!USERNAME.test(usuario) || [...password].length < 12 || encoder.encode(password).byteLength > 72) {
      return reply(400,"invalid");
    }
    const proof = data.proof;
    if (proof?.algorithm !== "SHA-256" || typeof proof.challenge !== "string" ||
        typeof proof.signature !== "string" || !HASH.test(proof.challenge) || !HASH.test(proof.signature) ||
        !Number.isInteger(proof.number) || proof.number < 0 || proof.number > MAX_PROOF ||
        typeof proof.salt !== "string" || proof.salt.length > 260) return reply(400,"proof");
    const params = extractParams(proof);
    if (params.use !== "personal_signup" || params.network !== network || !params.expires ||
        !await verifySolution(proof,proofKey)) return reply(400,"proof");

    const email = `${usuario}@${ACCOUNT_DOMAIN}`;
    const reservation = await internalPost("/rest/v1/rpc/registro_personal_admitir",{
      p_huella:network,p_prueba:proof.challenge,p_correo:email,
    });
    if (!reservation.ok) return reply(503,"unavailable");
    const admitted = await reservation.json();
    if (admitted !== "ok") {
      const status = admitted === "taken" ? 409 : admitted === "quota" ? 429 : 400;
      return reply(status,admitted);
    }
    const user = await internalPost("/auth/v1/admin/users", {
      email,
      password,
      email_confirm: true,
      app_metadata: { chira_account: "personal" },
    });
    // If Auth times out, keep the reservation until it expires.
    if (user.ok || (user.status>=400 && user.status<500)) {
      await internalPost("/rest/v1/rpc/registro_personal_liberar",{
        p_correo:email,p_prueba:proof.challenge,
      }).catch(()=>{});
    }
    if (user.ok) return reply(201,"created");
    const problem = await user.json().catch(() => null);
    if (problem?.error_code === "email_exists" || problem?.code === "email_exists") {
      return reply(409, "taken");
    }
    if (problem?.error_code === "weak_password") return reply(400, "weak_password");
    return reply(503, "unavailable");
  } catch {
    return reply(503, "unavailable");
  }
});
