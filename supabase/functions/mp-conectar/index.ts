// El organizador pide conectar su cuenta de Mercado Pago: devuelve la liga de autorización.
import { CORS, db, json, MP_ID, REDIRECT } from "../_comun/mp.ts";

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
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
