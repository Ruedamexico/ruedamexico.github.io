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
async function tokenDe(owner) {
  const { data } = await db.from("org_mp").select("*").eq("owner", owner).maybeSingle();
  if (!data) return null;
  const vence = data.expira ? new Date(data.expira).getTime() : 0;
  if (data.refresh_token && vence - Date.now() < 15 * 864e5) {
    try {
      const d = await token({ grant_type: "refresh_token", refresh_token: data.refresh_token });
      await guardaToken(owner, d);
      return d.access_token;
    } catch (_) {
    }
  }
  return data.access_token;
}

// functions/mp-pagar/index.ts
var r2 = (n) => Math.round(n * 100) / 100;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { codigo } = await req.json().catch(() => ({}));
    if (!codigo) return json({ error: "Falta el c\xF3digo del pase." }, 400);
    const { data: i } = await db.from("inscripciones").select("*").eq("codigo", String(codigo).trim().toUpperCase()).maybeSingle();
    if (!i) return json({ error: "No encontramos ese pase." }, 404);
    if (i.estado !== "pendiente") return json({ error: "Este pase ya no tiene pago pendiente." }, 400);
    let lista = [i];
    if (i.paquete) {
      const { data } = await db.from("inscripciones").select("*").eq("paquete", i.paquete).eq("estado", "pendiente");
      if (data?.length) lista = data;
    }
    const ids = lista.map((x) => x.carrera_id);
    const { data: cars } = await db.from("carreras").select("id,owner,carrera,fecha").in("id", ids);
    const owners = new Set((cars || []).map((c) => c.owner));
    if (owners.size !== 1) return json({ error: "Este pago no se puede hacer en l\xEDnea. P\xE1gale al organizador." }, 400);
    const owner = [...owners][0];
    const { data: cfgs } = await db.from("inscripcion_config").select("carrera_id,pago_linea,costo").in("carrera_id", ids);
    if (!cfgs?.length || cfgs.some((c) => !c.pago_linea)) return json({ error: "El organizador no acepta pago en l\xEDnea en esta carrera." }, 400);
    const costo = new Map(cfgs.map((c) => [c.carrera_id, Number(c.costo) || 0]));
    const precio = r2(lista.reduce((s, x) => s + (Number(x.monto) || costo.get(x.carrera_id) || 0), 0));
    if (precio <= 0) return json({ error: "Esta inscripci\xF3n no tiene costo para pagar en l\xEDnea." }, 400);
    const tk = await tokenDe(owner);
    if (!tk) return json({ error: "El organizador a\xFAn no conecta su Mercado Pago." }, 400);
    const { data: cargo } = await db.rpc("cargo_servicio", { precio });
    const { data: t } = await db.from("rm_tarifas").select("*").eq("id", 1).single();
    const comision = r2(precio * Number(t?.rm_pct || 0) + Number(t?.rm_fijo || 0));
    const total = r2(precio + Number(cargo || 0));
    const pg = await db.from("pagos").insert({ owner, inscripciones: lista.map((x) => x.id), precio, cargo: Number(cargo || 0), comision_rm: comision, total }).select().single();
    if (pg.error) return json({ error: pg.error.message }, 500);
    const car = cars.find((c) => c.id === i.carrera_id);
    const titulo = lista.length > 1 ? `Inscripci\xF3n paquete del serial (${lista.length} fechas) - ${i.nombre}` : `Inscripci\xF3n ${car.carrera} - ${i.nombre}`;
    const pref = {
      items: [
        { id: "inscripcion", title: titulo.slice(0, 250), quantity: 1, unit_price: precio, currency_id: "MXN" },
        { id: "cargo", title: "Cargo por servicio (pago en l\xEDnea)", quantity: 1, unit_price: Number(cargo || 0), currency_id: "MXN" }
      ].filter((x) => x.unit_price > 0),
      external_reference: String(pg.data.id),
      statement_descriptor: "RUEDAMEXICO",
      notification_url: `${URL_SB}/functions/v1/mp-aviso?pago=${pg.data.id}`,
      back_urls: { success: `${SITIO}?pase=${i.codigo}`, pending: `${SITIO}?pase=${i.codigo}`, failure: `${SITIO}?pase=${i.codigo}` },
      auto_return: "approved",
      expires: true,
      expiration_date_to: new Date(Date.now() + 3 * 864e5).toISOString()
    };
    if (comision > 0) pref.marketplace_fee = comision;
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${tk}`, "Content-Type": "application/json", "X-Idempotency-Key": `rm-pago-${pg.data.id}` },
      body: JSON.stringify(pref)
    });
    const d = await r.json();
    if (!r.ok || !d.init_point) {
      console.error(d);
      await db.from("pagos").update({ estado: "error" }).eq("id", pg.data.id);
      return json({ error: "Mercado Pago no acept\xF3 el cobro. Intenta m\xE1s tarde." }, 502);
    }
    await db.from("pagos").update({ preferencia: d.id }).eq("id", pg.data.id);
    return json({ url: d.init_point, precio, cargo: Number(cargo || 0), total });
  } catch (e) {
    console.error(e);
    return json({ error: String(e.message || e) }, 500);
  }
});
