-- Rueda México: cobro en línea con Mercado Pago (tarjeta, OXXO, transferencia).
-- Cada organizador conecta SU cuenta de Mercado Pago (OAuth); el dinero le cae directo.
-- El corredor paga aparte un "cargo por servicio" que cubre la comisión de Mercado Pago (y la de Rueda México, si algún día se cobra),
-- para que el organizador reciba completo el precio de su inscripción.
-- Se corre una vez en Supabase > SQL Editor. Se puede volver a correr.

-- Tarifas (las edita el admin). pct y fijo = comisión de Mercado Pago antes de IVA; rm_pct/rm_fijo = comisión de Rueda México (0 por ahora).
create table if not exists public.rm_tarifas (
  id int primary key default 1 check (id = 1),
  pct numeric not null default 0.0349,
  fijo numeric not null default 4,
  iva numeric not null default 0.16,
  rm_pct numeric not null default 0,
  rm_fijo numeric not null default 0,
  actualizado timestamptz not null default now()
);
insert into public.rm_tarifas (id) values (1) on conflict do nothing;
alter table public.rm_tarifas enable row level security;
drop policy if exists tar_ver on public.rm_tarifas;
create policy tar_ver on public.rm_tarifas for select to anon, authenticated using (true);
drop policy if exists tar_admin on public.rm_tarifas;
create policy tar_admin on public.rm_tarifas for update to authenticated using (public.es_admin()) with check (public.es_admin());
grant select on public.rm_tarifas to anon;
grant select, update on public.rm_tarifas to authenticated;

-- Cargo por servicio para un precio: lo que hay que sumar para que el organizador reciba "precio" completo.
create or replace function public.cargo_servicio(precio numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select case when coalesce(precio, 0) <= 0 then 0 else
    ceil(((precio + t.fijo * (1 + t.iva) + precio * t.rm_pct + t.rm_fijo) / (1 - t.pct * (1 + t.iva)) - precio) * 100) / 100 end
  from public.rm_tarifas t where t.id = 1
$$;
grant execute on function public.cargo_servicio(numeric) to anon, authenticated;

-- Cuentas de Mercado Pago de organizadores: solo las funciones del servidor las leen (sin políticas).
create table if not exists public.org_mp (
  owner uuid primary key references auth.users(id) on delete cascade,
  mp_user_id text,
  access_token text not null,
  refresh_token text,
  public_key text,
  live boolean,
  expira timestamptz,
  conectado timestamptz not null default now()
);
alter table public.org_mp enable row level security;
revoke all on public.org_mp from anon, authenticated;

create table if not exists public.mp_estado (
  state text primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);
alter table public.mp_estado enable row level security;
revoke all on public.mp_estado from anon, authenticated;

-- ¿Mi cuenta de Mercado Pago está conectada?
create or replace function public.mi_mp() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('conectado', true, 'mp_user_id', mp_user_id, 'desde', conectado, 'live', live)
                   from public.org_mp where owner = auth.uid()), jsonb_build_object('conectado', false))
$$;
grant execute on function public.mi_mp() to authenticated;

-- Ajuste por carrera: aceptar pago en línea.
alter table public.inscripcion_config add column if not exists pago_linea boolean not null default false;

create or replace function public.mp_desconectar() returns void
language sql security definer set search_path = public as $$
  delete from public.org_mp where owner = auth.uid();
  update public.inscripcion_config set pago_linea = false where carrera_id in (select id from public.carreras where owner = auth.uid());
$$;

grant execute on function public.mp_desconectar() to authenticated;

-- Inscripciones: forma de pago "mercadopago", cargo por servicio y referencia del pago.
alter table public.inscripciones add column if not exists cargo_servicio numeric;
alter table public.inscripciones add column if not exists pago_ref text;
alter table public.inscripciones drop constraint if exists inscripciones_forma_pago_check;
alter table public.inscripciones add constraint inscripciones_forma_pago_check
  check (forma_pago in ('efectivo','transferencia','cortesia','mercadopago') or forma_pago is null);

-- Pagos en línea (uno por intento de pago; puede cubrir varias inscripciones, p. ej. un paquete del serial).
create table if not exists public.pagos (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  inscripciones bigint[] not null,
  precio numeric not null,
  cargo numeric not null,
  comision_rm numeric not null default 0,
  total numeric not null,
  preferencia text,
  mp_payment_id text,
  estado text not null default 'creado',
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table public.pagos enable row level security;
drop policy if exists pagos_dueno on public.pagos;
create policy pagos_dueno on public.pagos for select to authenticated using (owner = auth.uid() or public.es_admin());
grant select on public.pagos to authenticated;

-- El pase ahora dice si se puede pagar en línea y cuánto.
create or replace function public.mi_inscripcion(p_codigo text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('codigo', i.codigo, 'nombre', i.nombre, 'categoria', i.categoria, 'club', i.club,
    'numero', i.numero, 'estado', i.estado, 'entregado', i.entregado, 'carrera_id', c.id, 'carrera', c.carrera, 'fecha', c.fecha,
    'costo', g.costo, 'instrucciones', g.pago_instrucciones, 'lugar', c.datos->>'Salida y meta', 'ciudad', c.datos->>'Ciudad',
    'hora', c.datos->>'Hora salida', 'kit', c.datos->>'Entrega de kit', 'monto', i.monto, 'paquete', i.paquete, 'forma_pago', i.forma_pago,
    'pago_linea', coalesce(g.pago_linea, false) and exists(select 1 from public.org_mp m where m.owner = c.owner),
    'por_pagar', case when i.paquete is null then i.monto else (select sum(x.monto) from public.inscripciones x where x.paquete = i.paquete and x.estado = 'pendiente') end)
  from public.inscripciones i join public.carreras c on c.id = i.carrera_id
  left join public.inscripcion_config g on g.carrera_id = c.id
  where i.codigo = upper(trim(p_codigo))
$$;
grant execute on function public.mi_inscripcion(text) to anon, authenticated;
