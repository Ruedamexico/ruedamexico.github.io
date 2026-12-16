// Utilidades compartidas de las funciones de Mercado Pago (Rueda México).
import { createClient } from "npm:@supabase/supabase-js@2";

export const URL_SB = Deno.env.get("SUPABASE_URL")!;
// Llave del servidor: la clásica o la nueva (sb_secret_...).
const llave = (() => {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try { const o = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return o.default || Object.values(o)[0]; } catch (_) { return ""; }
})() as string;
export const db = createClient(URL_SB, llave, { auth: { persistSession: false } });
export const MP_ID = Deno.env.get("MP_CLIENT_ID") ?? "";
export const MP_SECRET = Deno.env.get("MP_CLIENT_SECRET") ?? "";
export const SITIO = Deno.env.get("RM_SITIO") ?? "https://ruedamexico.mx/";
export const REDIRECT = `${URL_SB}/functions/v1/mp-oauth`;

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-rm-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
export const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Pide token a Mercado Pago (código de autorización o refresh).
export async function token(params: Record<string, string>) {
  const r = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: MP_ID, client_secret: MP_SECRET, ...params }),
  });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw new Error("Mercado Pago no dio el token: " + (d.message || d.error || r.status));
  return d;
}

export async function guardaToken(owner: string, d: any) {
  const { error } = await db.from("org_mp").upsert({
    owner,
    mp_user_id: String(d.user_id ?? ""),
    access_token: d.access_token,
    refresh_token: d.refresh_token ?? null,
    public_key: d.public_key ?? null,
    live: d.live_mode ?? null,
    expira: new Date(Date.now() + (Number(d.expires_in) || 15552000) * 1000).toISOString(),
    conectado: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

// Token vigente del organizador (lo renueva si vence en menos de 15 días).
export async function tokenDe(owner: string): Promise<string | null> {
  const { data } = await db.from("org_mp").select("*").eq("owner", owner).maybeSingle();
  if (!data) return null;
  const vence = data.expira ? new Date(data.expira).getTime() : 0;
  if (data.refresh_token && vence - Date.now() < 15 * 864e5) {
    try {
      const d = await token({ grant_type: "refresh_token", refresh_token: data.refresh_token });
      await guardaToken(owner, d);
      return d.access_token;
    } catch (_) { /* si falla, se intenta con el que hay */ }
  }
  return data.access_token;
}
