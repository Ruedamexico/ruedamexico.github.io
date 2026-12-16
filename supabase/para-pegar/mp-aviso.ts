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

// functions/mp-aviso/index.ts
var ok = () => new Response("ok", { status: 200 });
Deno.serve(async (req) => {
  try {
    const u = new URL(req.url);
    const pagoId = Number(u.searchParams.get("pago"));
    let mpId = u.searchParams.get("data.id") || (u.searchParams.get("topic") === "payment" ? u.searchParams.get("id") : null);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (b?.type && b.type !== "payment") return ok();
      mpId = mpId || b?.data?.id;
    }
    if (!pagoId || !mpId) return ok();
    const { data: pg } = await db.from("pagos").select("*").eq("id", pagoId).maybeSingle();
    if (!pg || pg.estado === "aprobado") return ok();
    const tk = await tokenDe(pg.owner);
    if (!tk) return ok();
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(mpId))}`, { headers: { Authorization: `Bearer ${tk}` } });
    if (!r.ok) return ok();
    const p = await r.json();
    if (String(p.external_reference) !== String(pg.id)) return ok();
    const ahora = (/* @__PURE__ */ new Date()).toISOString();
    if (p.status === "approved" && Number(p.transaction_amount) + 0.01 >= Number(pg.total)) {
      const { data: ins } = await db.from("inscripciones").select("id,monto,carrera_id").in("id", pg.inscripciones).eq("estado", "pendiente");
      const n = ins?.length || 0;
      for (const x of ins || []) {
        const parte = Number(pg.precio) / (pg.inscripciones.length || 1);
        await db.from("inscripciones").update({
          estado: "pagada",
          forma_pago: "mercadopago",
          pago_ref: String(p.id),
          monto: Number(x.monto) || Math.round(parte * 100) / 100,
          cargo_servicio: Math.round(Number(pg.cargo) / (pg.inscripciones.length || 1) * 100) / 100
        }).eq("id", x.id);
      }
      await db.from("pagos").update({ estado: "aprobado", mp_payment_id: String(p.id), actualizado: ahora }).eq("id", pg.id);
      console.log(`pago ${pg.id} aprobado, ${n} inscripciones`);
    } else {
      await db.from("pagos").update({ estado: String(p.status || "desconocido"), mp_payment_id: String(p.id), actualizado: ahora }).eq("id", pg.id);
    }
    return ok();
  } catch (e) {
    console.error(e);
    return ok();
  }
});
