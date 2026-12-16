// functions/_comun/mp.ts
import { createClient } from "npm:@supabase/supabase-js@2";
var URL_SB = Deno.env.get("SUPABASE_URL");
var llave = (() => {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try {
    const o = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return o.default || Object.values(o)[0];
  } catch (_) {
    return "";
  }
})();
var db = createClient(URL_SB, llave, { auth: { persistSession: false } });
var MP_ID = Deno.env.get("MP_CLIENT_ID") ?? "";
var MP_SECRET = Deno.env.get("MP_CLIENT_SECRET") ?? "";
var SITIO = Deno.env.get("RM_SITIO") ?? "https://ruedamexico.mx/";
var REDIRECT = `${URL_SB}/functions/v1/mp-oauth`;
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-rm-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};
var json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// functions/mp-conectar/index.ts
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (!MP_ID) return json({ error: "Falta configurar la app de Mercado Pago (MP_CLIENT_ID)." }, 500);
    const jwt = (req.headers.get("x-rm-token") || req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data, error } = await db.auth.getUser(jwt);
    if (error || !data?.user) return json({ error: "Entra a tu cuenta de organizador." }, 401);
    const state = crypto.randomUUID().replace(/-/g, "");
    await db.from("mp_estado").delete().lt("creado", new Date(Date.now() - 864e5).toISOString());
    const ins = await db.from("mp_estado").insert({ state, owner: data.user.id });
    if (ins.error) return json({ error: ins.error.message }, 500);
    const u = new URL("https://auth.mercadopago.com.mx/authorization");
    u.searchParams.set("client_id", MP_ID);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("platform_id", "mp");
    u.searchParams.set("state", state);
    u.searchParams.set("redirect_uri", REDIRECT);
    return json({ url: u.toString() });
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
});
