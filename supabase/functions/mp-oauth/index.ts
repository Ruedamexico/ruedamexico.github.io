// Mercado Pago regresa aquí después de que el organizador autoriza. Guarda su token y lo manda a su panel.
import { db, guardaToken, REDIRECT, SITIO, token } from "../_comun/mp.ts";

const ir = (q: string) => new Response(null, { status: 302, headers: { Location: `${SITIO}?mp=${q}#panel` } });

Deno.serve(async (req) => {
  const p = new URL(req.url).searchParams;
  const code = p.get("code"), state = p.get("state");
  if (!code || !state) return ir("error");
  const { data: st } = await db.from("mp_estado").select("*").eq("state", state).maybeSingle();
  await db.from("mp_estado").delete().eq("state", state);
  if (!st || Date.now() - new Date(st.creado).getTime() > 30 * 60e3) return ir("error");
  try {
    const d = await token({ grant_type: "authorization_code", code, redirect_uri: REDIRECT });
    await guardaToken(st.owner, d);
    return ir("ok");
  } catch (e) {
    console.error(e);
    return ir("error");
  }
});
