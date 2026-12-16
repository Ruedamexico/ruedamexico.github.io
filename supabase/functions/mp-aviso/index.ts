// Mercado Pago avisa aquí cuando cambia un pago. Se consulta el pago real y, si está aprobado, se marcan pagadas las inscripciones.
import { db, tokenDe } from "../_comun/mp.ts";

const ok = () => new Response("ok", { status: 200 });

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
    const ahora = new Date().toISOString();
    if (p.status === "approved" && Number(p.transaction_amount) + 0.01 >= Number(pg.total)) {
      const { data: ins } = await db.from("inscripciones").select("id,monto,carrera_id").in("id", pg.inscripciones).eq("estado", "pendiente");
      const n = ins?.length || 0;
      for (const x of ins || []) {
        const parte = Number(pg.precio) / (pg.inscripciones.length || 1);
        await db.from("inscripciones").update({
          estado: "pagada", forma_pago: "mercadopago", pago_ref: String(p.id),
          monto: Number(x.monto) || Math.round(parte * 100) / 100,
          cargo_servicio: Math.round((Number(pg.cargo) / (pg.inscripciones.length || 1)) * 100) / 100,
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
