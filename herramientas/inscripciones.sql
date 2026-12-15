-- Rueda México: inscripciones, cobro en sitio, entrega de números y resultados.
-- Se corre una vez en Supabase > SQL Editor (después de supabase.sql). Se puede volver a correr.

-- ¿El usuario es dueño de la carrera (o admin)?
create or replace function public.es_dueno(cid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.carreras c where c.id = cid and (c.owner = auth.uid() or public.es_admin()))
$$;

-- Ajustes de inscripción de cada carrera (aparte de la ficha, para no mandarla a revisión).
create table if not exists public.inscripcion_config (
  carrera_id bigint primary key references public.carreras(id) on delete cascade,
  abierta boolean not null default false,
  categorias text[] not null default '{}',
  costo numeric,
  costo_sitio numeric,
  pago_instrucciones text,
  tallas text[] not null default '{}',
  num_inicio int not null default 1,
  actualizado timestamptz not null default now()
);
alter table public.inscripcion_config enable row level security;
drop policy if exists icfg_ver on public.inscripcion_config;
create policy icfg_ver on public.inscripcion_config for select to anon, authenticated
  using (exists(select 1 from public.carreras c where c.id = carrera_id and c.revision = 'publicada') or public.es_dueno(carrera_id));
drop policy if exists icfg_dueno on public.inscripcion_config;
create policy icfg_dueno on public.inscripcion_config for all to authenticated
  using (public.es_dueno(carrera_id)) with check (public.es_dueno(carrera_id));

-- Inscripciones. El público no las puede leer: solo el organizador de la carrera y admin.
create table if not exists public.inscripciones (
  id bigint generated always as identity primary key,
  carrera_id bigint not null references public.carreras(id) on delete cascade,
  codigo text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  nombre text not null,
  sexo text,
  nacimiento date,
  categoria text,
  club text,
  talla text,
  telefono text,
  correo text,
  ciudad text,
  numero int,
  estado text not null default 'pendiente' check (estado in ('pendiente','pagada','cancelada')),
  forma_pago text check (forma_pago in ('efectivo','transferencia','cortesia') or forma_pago is null),
  monto numeric,
  pagado_en timestamptz,
  entregado boolean not null default false,
  entregado_en timestamptz,
  origen text not null default 'en_linea' check (origen in ('en_linea','en_sitio')),
  notas text,
  creado timestamptz not null default now(),
  unique (carrera_id, numero)
);
create index if not exists insc_carrera on public.inscripciones (carrera_id);
alter table public.inscripciones enable row level security;
drop policy if exists insc_dueno on public.inscripciones;
create policy insc_dueno on public.inscripciones for all to authenticated
  using (public.es_dueno(carrera_id)) with check (public.es_dueno(carrera_id));

-- Al pagar: fecha de pago y número siguiente libre (desde num_inicio). Al entregar: hora.
create or replace function public.insc_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare ini int;
begin
  if new.estado = 'pagada' and (tg_op = 'INSERT' or old.estado is distinct from 'pagada') then
    new.pagado_en := coalesce(new.pagado_en, now());
  end if;
  if new.estado <> 'pagada' and tg_op = 'UPDATE' and old.estado = 'pagada' then
    new.pagado_en := null;
  end if;
  if new.estado = 'pagada' and new.numero is null then
    select coalesce(num_inicio, 1) into ini from public.inscripcion_config where carrera_id = new.carrera_id;
    perform pg_advisory_xact_lock(new.carrera_id);
    select greatest(coalesce(ini, 1), coalesce(max(numero), 0) + 1) into new.numero
      from public.inscripciones where carrera_id = new.carrera_id and numero >= coalesce(ini, 1);
  end if;
  if new.entregado and (tg_op = 'INSERT' or not old.entregado) then new.entregado_en := now(); end if;
  if not new.entregado then new.entregado_en := null; end if;
  return new;
end $$;
drop trigger if exists insc_guard on public.inscripciones;
create trigger insc_guard before insert or update on public.inscripciones for each row execute function public.insc_guard();

-- Inscripción en línea (sin cuenta): solo si la carrera está publicada, abierta y no ha pasado.
create or replace function public.inscribir(p_carrera bigint, p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare cfg public.inscripcion_config; car public.carreras; cod text;
begin
  select * into car from public.carreras where id = p_carrera;
  select * into cfg from public.inscripcion_config where carrera_id = p_carrera;
  if car.id is null or car.revision <> 'publicada' or cfg.carrera_id is null or not cfg.abierta then
    raise exception 'La inscripción en línea de esta carrera está cerrada.';
  end if;
  if car.fecha < (now() at time zone 'America/Mexico_City')::date then
    raise exception 'Esta carrera ya pasó.';
  end if;
  if coalesce(trim(p->>'nombre'), '') = '' or length(regexp_replace(coalesce(p->>'telefono',''), '\D', '', 'g')) <> 10 then
    raise exception 'Falta el nombre o el teléfono (10 dígitos).';
  end if;
  if array_length(cfg.categorias, 1) > 0 and not ((p->>'categoria') = any(cfg.categorias)) then
    raise exception 'Elige una categoría de la lista.';
  end if;
  insert into public.inscripciones (carrera_id, nombre, sexo, nacimiento, categoria, club, talla, telefono, correo, ciudad, monto, origen)
  values (p_carrera, left(trim(p->>'nombre'), 120), left(p->>'sexo', 20), nullif(p->>'nacimiento','')::date,
          left(p->>'categoria', 80), left(nullif(trim(p->>'club'),''), 120), left(nullif(p->>'talla',''), 10),
          regexp_replace(p->>'telefono', '\D', '', 'g'), left(nullif(trim(p->>'correo'),''), 120), left(nullif(trim(p->>'ciudad'),''), 80),
          cfg.costo, 'en_linea')
  returning codigo into cod;
  return cod;
end $$;

-- El corredor consulta su pase con su código.
create or replace function public.mi_inscripcion(p_codigo text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('codigo', i.codigo, 'nombre', i.nombre, 'categoria', i.categoria, 'club', i.club,
    'numero', i.numero, 'estado', i.estado, 'entregado', i.entregado, 'carrera_id', c.id, 'carrera', c.carrera, 'fecha', c.fecha,
    'costo', g.costo, 'instrucciones', g.pago_instrucciones, 'lugar', c.datos->>'Salida y meta', 'ciudad', c.datos->>'Ciudad',
    'hora', c.datos->>'Hora salida', 'kit', c.datos->>'Entrega de kit')
  from public.inscripciones i join public.carreras c on c.id = i.carrera_id
  left join public.inscripcion_config g on g.carrera_id = c.id
  where i.codigo = upper(trim(p_codigo))
$$;

-- Resultados que sube el organizador; el público los ve si la carrera está publicada.
create table if not exists public.resultados (
  id bigint generated always as identity primary key,
  carrera_id bigint not null references public.carreras(id) on delete cascade,
  categoria text,
  pos int,
  numero int,
  nombre text not null,
  club text,
  tiempo text,
  creado timestamptz not null default now()
);
create index if not exists res_carrera on public.resultados (carrera_id);
alter table public.resultados enable row level security;
drop policy if exists res_ver on public.resultados;
create policy res_ver on public.resultados for select to anon, authenticated
  using (exists(select 1 from public.carreras c where c.id = carrera_id and c.revision = 'publicada') or public.es_dueno(carrera_id));
drop policy if exists res_dueno on public.resultados;
create policy res_dueno on public.resultados for all to authenticated
  using (public.es_dueno(carrera_id)) with check (public.es_dueno(carrera_id));

grant select on public.inscripcion_config, public.resultados to anon;
grant select, insert, update, delete on public.inscripcion_config, public.inscripciones, public.resultados to authenticated;
revoke all on function public.inscribir(bigint, jsonb) from public;
grant execute on function public.inscribir(bigint, jsonb) to anon, authenticated;
grant execute on function public.mi_inscripcion(text) to anon, authenticated;
grant execute on function public.es_dueno(bigint) to anon, authenticated;
