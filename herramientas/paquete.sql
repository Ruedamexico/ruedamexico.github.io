-- Rueda México: precio por todo el serial (paquete) e inscripción a todas las fechas con un clic.
-- Se corre una vez en Supabase > SQL Editor (después de seriales.sql). Se puede volver a correr.

alter table public.seriales_org add column if not exists precio numeric;        -- vacío = sin paquete
alter table public.inscripciones add column if not exists serial_id bigint;       -- inscrito con paquete de este serial
alter table public.inscripciones add column if not exists paquete text;          -- mismo código en todas las fechas del paquete
create index if not exists insc_paquete on public.inscripciones (paquete);

-- Inscribir a todas las fechas del serial: p = [{"corredor_id": "...", "categoria": "..."}].
-- El paquete se ofrece si el serial tiene precio, ninguna fecha ha pasado y todas tienen la inscripción abierta.
-- Cada fecha queda con su propio pase y número; el monto de cada una es precio / número de fechas.
create or replace function public.inscribir_serial(p_serial bigint, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.seriales_org; c public.corredores; it jsonb; f record; n int; cod text; paq text; ya int; out jsonb := '[]'::jsonb; lst jsonb;
  hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  if auth.uid() is null then raise exception 'Entra a tu cuenta para inscribirte.'; end if;
  select * into s from public.seriales_org where id = p_serial;
  if s.id is null or s.precio is null then raise exception 'Este serial no tiene precio por todas las fechas.'; end if;
  select count(*) into n from unnest(s.carreras) cid;
  if n = 0 then raise exception 'El serial no tiene fechas.'; end if;
  if exists(select 1 from unnest(s.carreras) cid left join public.carreras car on car.id = cid
            left join public.inscripcion_config g on g.carrera_id = cid
            where car.id is null or car.revision <> 'publicada' or car.fecha < hoy or g.carrera_id is null or not g.abierta) then
    raise exception 'El paquete del serial ya no está disponible: inscríbete fecha por fecha.';
  end if;
  if jsonb_array_length(p) = 0 then raise exception 'Elige al menos a una persona.'; end if;
  for it in select * from jsonb_array_elements(p) loop
    select * into c from public.corredores where id = (it->>'corredor_id')::uuid and cuenta = auth.uid();
    if c.id is null then raise exception 'Esa persona no está en tu cuenta.'; end if;
    select count(*) into ya from public.inscripciones where corredor_id = c.id and estado <> 'cancelada' and carrera_id = any(s.carreras);
    if ya > 0 then raise exception '% ya está inscrito en alguna fecha de este serial. Inscríbelo en las demás fecha por fecha.', c.nombre; end if;
    paq := upper(substr(md5(gen_random_uuid()::text), 1, 8)); lst := '[]'::jsonb;
    for f in select car.id, car.fecha, car.carrera, g.categorias from unnest(s.carreras) cid join public.carreras car on car.id = cid
             join public.inscripcion_config g on g.carrera_id = cid order by car.fecha loop
      if array_length(f.categorias, 1) > 0 and not ((it->>'categoria') = any(f.categorias)) then
        raise exception 'La categoría % no existe en %. Avísale al organizador.', it->>'categoria', f.carrera;
      end if;
      insert into public.inscripciones (carrera_id, cuenta, corredor_id, nombre, curp, sexo, nacimiento, categoria, club, talla, telefono, ciudad, foto, emergencia, monto, origen, serial_id, paquete, notas)
      values (f.id, auth.uid(), c.id, c.nombre, c.curp, c.sexo, c.nacimiento, left(it->>'categoria', 80), c.club, c.talla,
              coalesce(c.telefono, (select telefono from public.corredores where cuenta = auth.uid() and titular limit 1)),
              c.ciudad, c.foto, nullif(concat_ws(' ', c.emergencia_nombre, c.emergencia_tel), ''), round(s.precio / n, 2), 'en_linea',
              s.id, paq, 'Paquete ' || s.nombre)
      returning codigo into cod;
      lst := lst || jsonb_build_object('carrera', f.carrera, 'fecha', f.fecha, 'codigo', cod);
    end loop;
    out := out || jsonb_build_object('nombre', c.nombre, 'paquete', paq, 'fechas', lst);
  end loop;
  return out;
end $$;
revoke all on function public.inscribir_serial(bigint, jsonb) from public;
grant execute on function public.inscribir_serial(bigint, jsonb) to authenticated;

-- Para la página del serial: qué fechas tienen la inscripción abierta (sin datos de inscritos).
create or replace function public.serial_estado(p_serial bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', car.id, 'abierta', coalesce(g.abierta, false), 'costo', g.costo,
    'categorias', coalesce(to_jsonb(g.categorias), '[]'::jsonb), 'resultados', exists(select 1 from public.resultados r where r.carrera_id = car.id))), '[]'::jsonb)
  from public.seriales_org s, unnest(s.carreras) cid join public.carreras car on car.id = cid
  left join public.inscripcion_config g on g.carrera_id = cid
  where s.id = p_serial and car.revision = 'publicada'
$$;
grant execute on function public.serial_estado(bigint) to anon, authenticated;
