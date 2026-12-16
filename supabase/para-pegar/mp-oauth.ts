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
async function token(params) {
  const r = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: MP_ID, client_secret: MP_SECRET, ...params })
  });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw new Error("Mercado Pago no dio el token: " + (d.message || d.error || r.status));
  return d;
}
async function guardaToken(owner, d) {
  const { error } = await db.from("org_mp").upsert({
    owner,
    mp_user_id: String(d.user_id ?? ""),
    access_token: d.access_token,
    refresh_token: d.refresh_token ?? null,
    public_key: d.public_key ?? null,
    live: d.live_mode ?? null,
    expira: new Date(Date.now() + (Number(d.expires_in) || 15552e3) * 1e3).toISOString(),
    conectado: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (error) throw new Error(error.message);
}

// functions/mp-oauth/index.ts
var ir = (q) => new Response(null, { status: 302, headers: { Location: `${SITIO}?mp=${q}#panel` } });
Deno.serve(async (req) => {
  const p = new URL(req.url).searchParams;
  const code = p.get("code"), state = p.get("state");
  if (!code || !state) return ir("error");
  const { data: st } = await db.from("mp_estado").select("*").eq("state", state).maybeSingle();
  await db.from("mp_estado").delete().eq("state", state);
  if (!st || Date.now() - new Date(st.creado).getTime() > 30 * 6e4) return ir("error");
  try {
    const d = await token({ grant_type: "authorization_code", code, redirect_uri: REDIRECT });
    await guardaToken(st.owner, d);
    return ir("ok");
  } catch (e) {
    console.error(e);
    return ir("error");
  }
});
