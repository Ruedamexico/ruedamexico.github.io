// El corredor quiere pagar su pase en línea: crea el cobro en la cuenta de Mercado Pago del organizador.
// Precio de la inscripción completo para el organizador + "Cargo por servicio" aparte que paga el corredor.
import { CORS, db, json, SITIO, tokenDe, URL_SB } from "../_comun/mp.ts";

const r2 = (n: number) => Math.round(n * 100) / 100;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { codigo } = await req.json().catch(() => ({}));
    if (!codigo) return json({ error: "Falta el código del pase." }, 400);
    const { data: i } = await db.from("inscripciones").select("*").eq("codigo", String(codigo).trim().toUpperCase()).maybeSingle();
    if (!i) return json({ error: "No encontramos ese pase." }, 404);
    if (i.estado !== "pendiente") return json({ error: "Este pase ya no tiene pago pendiente." }, 400);
    // Paquete del serial: se cobran juntas todas las fechas pendientes.
    let lista = [i];
    if (i.paquete) {
      const { data } = await db.from("inscripciones").select("*").eq("paquete", i.paquete).eq("estado", "pendiente");
      if (data?.length) lista = data;
    }
    const ids = lista.map((x) => x.carrera_id);
    const { data: cars } = await db.from("carreras").select("id,owner,carrera,fecha").in("id", ids);
    const owners = new Set((cars || []).map((c) => c.owner));
    if (owners.size !== 1) return json({ error: "Este pago no se puede hacer en línea. Págale al organizador." }, 400);
    const owner = [...owners][0];
    const { data: cfgs } = await db.from("inscripcion_config").select("carrera_id,pago_linea,costo").in("carrera_id", ids);
    if (!cfgs?.length || cfgs.some((c) => !c.pago_linea)) return json({ error: "El organizador no acepta pago en línea en esta carrera." }, 400);
    const costo = new Map(cfgs.map((c) => [c.carrera_id, Number(c.costo) || 0]));
    const precio = r2(lista.reduce((s, x) => s + (Number(x.monto) || costo.get(x.carrera_id) || 0), 0));
    if (precio <= 0) return json({ error: "Esta inscripción no tiene costo para pagar en línea." }, 400);
    const tk = await tokenDe(owner);
    if (!tk) return json({ error: "El organizador aún no conecta su Mercado Pago." }, 400);

    const { data: cargo } = await db.rpc("cargo_servicio", { precio });
    const { data: t } = await db.from("rm_tarifas").select("*").eq("id", 1).single();
    const comision = r2(precio * Number(t?.rm_pct || 0) + Number(t?.rm_fijo || 0));
    const total = r2(precio + Number(cargo || 0));
    const pg = await db.from("pagos").insert({ owner, inscripciones: lista.map((x) => x.id), precio, cargo: Number(cargo || 0), comision_rm: comision, total }).select().single();
    if (pg.error) return json({ error: pg.error.message }, 500);

    const car = cars!.find((c) => c.id === i.carrera_id)!;
    const titulo = lista.length > 1
      ? `Inscripción paquete del serial (${lista.length} fechas) - ${i.nombre}`
      : `Inscripción ${car.carrera} - ${i.nombre}`;
    const pref: Record<string, unknown> = {
      items: [
        { id: "inscripcion", title: titulo.slice(0, 250), quantity: 1, unit_price: precio, currency_id: "MXN" },
        { id: "cargo", title: "Cargo por servicio (pago en línea)", quantity: 1, unit_price: Number(cargo || 0), currency_id: "MXN" },
      ].filter((x) => x.unit_price > 0),
      external_reference: String(pg.data.id),
      statement_descriptor: "RUEDAMEXICO",
      notification_url: `${URL_SB}/functions/v1/mp-aviso?pago=${pg.data.id}`,
      back_urls: { success: `${SITIO}?pase=${i.codigo}`, pending: `${SITIO}?pase=${i.codigo}`, failure: `${SITIO}?pase=${i.codigo}` },
      auto_return: "approved",
      expires: true,
      expiration_date_to: new Date(Date.now() + 3 * 864e5).toISOString(),
    };
    if (comision > 0) pref.marketplace_fee = comision;
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${tk}`, "Content-Type": "application/json", "X-Idempotency-Key": `rm-pago-${pg.data.id}` },
      body: JSON.stringify(pref),
    });
    const d = await r.json();
    if (!r.ok || !d.init_point) {
      console.error(d);
      await db.from("pagos").update({ estado: "error" }).eq("id", pg.data.id);
      return json({ error: "Mercado Pago no aceptó el cobro. Intenta más tarde." }, 502);
    }
    await db.from("pagos").update({ preferencia: d.id }).eq("id", pg.data.id);
    return json({ url: d.init_point, precio, cargo: Number(cargo || 0), total });
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
