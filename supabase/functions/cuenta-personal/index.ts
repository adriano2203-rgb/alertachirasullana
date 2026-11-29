const SITE_ORIGIN = "https://alertachirasullana.netlify.app";
const ACCOUNT_DOMAIN = "cuentas.alertachira.invalid";
const USERNAME = /^[a-z0-9][a-z0-9_-]{2,23}$/;
const encoder = new TextEncoder();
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

async function registerSlot(clientIp: string) {
  const day = new Date().toISOString().slice(0, 10);
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(serviceKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`registro|${day}|${clientIp}`));
  const fingerprint = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
  const answer = await internalPost("/rest/v1/rpc/registro_personal_reservar", { p_huella: fingerprint });
  if (!answer.ok) throw new Error("rate_limit_unavailable");
  return (await answer.json()) === true;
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

  const data = await smallJson(request);
  if (typeof data?.usuario !== "string" || typeof data?.password !== "string" || data.accepted !== true) {
    return reply(400, "invalid");
  }
  const usuario = data.usuario.trim().toLowerCase();
  const password = data.password;
  const passwordBytes = encoder.encode(password).byteLength;
  if (!USERNAME.test(usuario) || [...password].length < 12 || passwordBytes > 72) {
    return reply(400, "invalid");
  }

  // Supabase's external gateway runs behind Cloudflare. The shared fallback is
  // conservative if the trusted client address is absent.
  const clientIp = request.headers.get("cf-connecting-ip") || "shared";
  try {
    if (!await registerSlot(clientIp)) return reply(429, "quota");
    const user = await internalPost("/auth/v1/admin/users", {
      email: `${usuario}@${ACCOUNT_DOMAIN}`,
      password,
      email_confirm: true,
      app_metadata: { chira_account: "personal" },
    });
    if (user.ok) return reply(201, "created");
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
