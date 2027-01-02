-- Rueda México: tienda (compra y venta entre ciclistas).
-- Se corre en Supabase > SQL Editor después de corredores.sql. Se puede volver a correr.
-- Solo agrega tablas nuevas (articulos*, identidades); no cambia nada de carreras ni inscripciones.

-- CURP bien formado (formato, fecha real y dígito verificador). Regresa la fecha de nacimiento o null.
-- No consulta RENAPO: comprueba que el CURP es posible, no de quién es.
create or replace function public.curp_nacimiento(c text) returns date
language plpgsql immutable set search_path = public as $$
declare ch constant text := '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'; t int := 0; y int; f text;
begin
  c := upper(trim(coalesce(c, '')));
  if c !~ '^[A-Z][AEIOUX][A-Z]{2}[0-9]{6}[HMX][A-Z]{2}[B-DF-HJ-NP-TV-ZÑ]{3}[0-9A-Z][0-9]$' then return null; end if;
  for i in 1..17 loop t := t + (strpos(ch, substr(c, i, 1)) - 1) * (19 - i); end loop;
  if ((10 - t % 10) % 10)::text <> substr(c, 18, 1) then return null; end if;
  y := (case when substr(c, 17, 1) ~ '[0-9]' then 1900 else 2000 end) + substr(c, 5, 2)::int;
  f := y::text || '-' || substr(c, 7, 2) || '-' || substr(c, 9, 2);
  begin return f::date; exception when others then return null; end;
end $$;

create table if not exists public.articulos (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 4 and 90),
  categoria text not null check (categoria in ('Bicicletas','Cuadros','Ruedas y llantas','Componentes','Ropa y calzado','Cascos y protección','Electrónica','Rodillos','Accesorios','Otro')),
  condicion text not null check (condicion in ('Nuevo','Como nuevo','Buen estado','Con detalles','Para refacciones')),
  precio numeric not null check (precio > 0 and precio <= 2000000),
  negociable boolean not null default false,
  disciplina text check (char_length(disciplina) <= 20),
  marca text check (char_length(marca) <= 60),
  talla text check (char_length(talla) <= 30),
  rodada text check (char_length(rodada) <= 20),
  descripcion text check (char_length(descripcion) <= 2000),
  fotos text[] not null default '{}',
  estado text not null check (char_length(estado) between 3 and 40),
  ciudad text not null check (char_length(ciudad) between 2 and 80),
  envio boolean not null default false,
  carrera_ref text check (carrera_ref ~ '^[A-Z][0-9]{1,8}$'),
  situacion text not null default 'activo' check (situacion in ('activo','pausado','vendido','oculto')),
  revisado boolean not null default false,
  nota_admin text,
  creado timestamptz not null default now(),
  renovado timestamptz not null default now()
);
create index if not exists articulos_pub on public.articulos (situacion, renovado desc);
create index if not exists articulos_owner on public.articulos (owner);

-- Lo que no se publica: WhatsApp del vendedor y número de serie de la bici.
create table if not exists public.articulos_privado (
  articulo_id bigint primary key references public.articulos(id) on delete cascade,
  whatsapp text not null check (whatsapp ~ '^[0-9]{10}$'),
  serie text check (char_length(serie) <= 60)
);
create table if not exists public.articulos_contactos (
  articulo_id bigint not null references public.articulos(id) on delete cascade,
  usuario uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  primary key (articulo_id, usuario)
);
create index if not exists art_contactos_usuario on public.articulos_contactos (usuario, creado);
create table if not exists public.articulos_reportes (
  articulo_id bigint not null references public.articulos(id) on delete cascade,
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  motivo text not null check (char_length(motivo) between 3 and 500),
  creado timestamptz not null default now(),
  primary key (articulo_id, usuario)
);

alter table public.articulos enable row level security;
alter table public.articulos_privado enable row level security;
alter table public.articulos_contactos enable row level security;
alter table public.articulos_reportes enable row level security;

drop policy if exists art_ver on public.articulos;
create policy art_ver on public.articulos for select to anon, authenticated
  using (situacion in ('activo','vendido') or owner = auth.uid() or public.es_admin());
drop policy if exists art_editar on public.articulos;
create policy art_editar on public.articulos for update to authenticated
  using (owner = auth.uid() or public.es_admin()) with check (owner = auth.uid() or public.es_admin());
drop policy if exists art_borrar on public.articulos;
create policy art_borrar on public.articulos for delete to authenticated using (owner = auth.uid() or public.es_admin());
drop policy if exists artp_ver on public.articulos_privado;
create policy artp_ver on public.articulos_privado for select to authenticated
  using (public.es_admin() or exists (select 1 from public.articulos a where a.id = articulo_id and a.owner = auth.uid()));
drop policy if exists artr_ver on public.articulos_reportes;
create policy artr_ver on public.articulos_reportes for select to authenticated using (public.es_admin());

revoke all on public.articulos, public.articulos_privado, public.articulos_contactos, public.articulos_reportes from anon, authenticated;
-- nota_admin y revisado no se dan al público; se leen por las funciones de abajo.
grant select (id, owner, titulo, categoria, condicion, precio, negociable, disciplina, marca, talla, rodada, descripcion, fotos, estado, ciudad, envio, carrera_ref, situacion, creado, renovado)
  on public.articulos to anon, authenticated;
grant update (situacion), delete on public.articulos to authenticated;
grant select on public.articulos_privado, public.articulos_reportes to authenticated;

-- Identificación oficial: la piden comprador y vendedor. La imagen va en un bucket privado que solo
-- ven su dueño y el admin, y se borra al terminar la revisión. Queda la fecha y el resultado.
create table if not exists public.identidades (
  cuenta uuid primary key references auth.users(id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  nombre text not null,
  curp text not null,
  archivo text not null,
  nota text,
  aviso_aceptado timestamptz not null default now(),
  enviado timestamptz not null default now(),
  revisado timestamptz
);
-- Un mismo CURP no puede quedar aprobado en dos cuentas.
create unique index if not exists identidad_curp on public.identidades (curp) where estado = 'aprobada';
alter table public.identidades enable row level security;
revoke all on public.identidades from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('identidades', 'identidades', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "identidades_subir" on storage.objects;
create policy "identidades_subir" on storage.objects for insert to authenticated
with check (bucket_id = 'identidades' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "identidades_ver" on storage.objects;
create policy "identidades_ver" on storage.objects for select to authenticated
using (bucket_id = 'identidades' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin()));
drop policy if exists "identidades_borrar" on storage.objects;
create policy "identidades_borrar" on storage.objects for delete to authenticated
using (bucket_id = 'identidades' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin()));

-- Qué le falta a la cuenta para comprar o vender. Null = lista.
-- Si cambia su nombre o CURP después de aprobada, tiene que mandar identificación otra vez.
create or replace function public.cuenta_falta() returns text
language plpgsql stable security definer set search_path = public as $$
declare c public.corredores; n date; d public.identidades;
begin
  if auth.uid() is null then return 'cuenta'; end if;
  select * into c from public.corredores where cuenta = auth.uid() and titular order by creado limit 1;
  if c.id is null then return 'perfil'; end if;
  n := public.curp_nacimiento(c.curp);
  if n is null then return 'curp'; end if;
  if n > ((now() at time zone 'America/Mexico_City')::date - interval '18 years') then return 'edad'; end if;
  select * into d from public.identidades where cuenta = auth.uid();
  if d.cuenta is null or d.curp <> upper(trim(c.curp)) or d.nombre <> c.nombre then return 'identidad'; end if;
  return case d.estado when 'aprobada' then null when 'pendiente' then 'pendiente' else 'rechazada' end;
end $$;
create or replace function public.mi_identidad() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('falta', public.cuenta_falta(),
    'nota', (select nota from public.identidades where cuenta = auth.uid() and estado = 'rechazada'),
    'nombre', (select nombre from public.corredores where cuenta = auth.uid() and titular order by creado limit 1))
$$;
create or replace function public.exige_cuenta() returns void
language plpgsql stable security definer set search_path = public as $$
declare f text := public.cuenta_falta();
begin
  if f is not null then
    raise exception '%', case f when 'cuenta' then 'Entra a tu cuenta.' when 'edad' then 'La tienda es para mayores de edad.'
      when 'pendiente' then 'Estamos revisando tu identificación.' when 'identidad' then 'Falta tu identificación.'
      when 'rechazada' then 'Hay que volver a mandar tu identificación.' else 'Primero completa tus datos con tu CURP.' end;
  end if;
end $$;
create or replace function public.enviar_identidad(p_archivo text, p_acepta boolean) returns void
language plpgsql security definer set search_path = public as $$
declare f text := public.cuenta_falta(); c public.corredores;
begin
  if f is null then raise exception 'Tu identidad ya está aprobada.'; end if;
  if f not in ('identidad', 'rechazada') then perform public.exige_cuenta(); end if;
  if not coalesce(p_acepta, false) then raise exception 'Acepta el aviso de privacidad.'; end if;
  if p_archivo !~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]+$')
     or not exists (select 1 from storage.objects where bucket_id = 'identidades' and name = p_archivo) then
    raise exception 'No recibimos la foto. Súbela de nuevo.';
  end if;
  select * into c from public.corredores where cuenta = auth.uid() and titular order by creado limit 1;
  insert into public.identidades (cuenta, nombre, curp, archivo) values (auth.uid(), c.nombre, upper(trim(c.curp)), p_archivo)
  on conflict (cuenta) do update set estado = 'pendiente', nombre = excluded.nombre, curp = excluded.curp, archivo = excluded.archivo,
    nota = null, aviso_aceptado = now(), enviado = now(), revisado = null;
end $$;

-- Administración: pendientes, y las ya revisadas cuya imagen todavía no se borra.
create or replace function public.identidades_admin() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo administradores.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('cuenta', d.cuenta, 'estado', d.estado, 'nombre', d.nombre, 'curp', d.curp,
      'nacimiento', public.curp_nacimiento(d.curp), 'archivo', d.archivo, 'enviado', d.enviado,
      'repetido', exists (select 1 from public.identidades o where o.curp = d.curp and o.cuenta <> d.cuenta)) order by d.enviado), '[]'::jsonb)
    from public.identidades d
    where d.estado = 'pendiente' or exists (select 1 from storage.objects x where x.bucket_id = 'identidades' and x.name = d.archivo));
end $$;
-- p_archivo: la imagen que el admin vio, para no aprobar otra que llegó después.
create or replace function public.identidad_revisar(p_cuenta uuid, p_archivo text, p_aprobar boolean, p_nota text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo administradores.'; end if;
  update public.identidades set estado = case when p_aprobar then 'aprobada' else 'rechazada' end,
    nota = case when p_aprobar then null else nullif(trim(p_nota), '') end, revisado = now()
  where cuenta = p_cuenta and archivo = p_archivo and estado = 'pendiente';
  if not found then raise exception 'Esta identificación ya cambió. Actualiza la página.'; end if;
exception when unique_violation then raise exception 'Ese CURP ya está aprobado en otra cuenta.';
end $$;

-- Publicar o editar. p_id nulo = nuevo.
create or replace function public.guardar_articulo(p_id bigint, p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare a public.articulos; f text[]; wa text; nid bigint;
begin
  perform public.exige_cuenta();
  wa := regexp_replace(coalesce(p->>'whatsapp', ''), '\D', '', 'g');
  if wa !~ '^[0-9]{10}$' then raise exception 'El WhatsApp debe tener 10 dígitos.'; end if;
  select coalesce(array_agg(x), '{}') into f from jsonb_array_elements_text(coalesce(p->'fotos', '[]'::jsonb)) x;
  if cardinality(f) = 0 then raise exception 'Sube al menos una foto.'; end if;
  if cardinality(f) > 6 then raise exception 'Máximo 6 fotos.'; end if;
  -- solo fotos subidas por la misma cuenta a nuestro almacenamiento
  if exists (select 1 from unnest(f) x where x !~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/archivos/' || auth.uid()::text || '/[A-Za-z0-9._-]+$')) then
    raise exception 'Una de las fotos no es válida. Súbela de nuevo.';
  end if;
  if p_id is null then
    perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
    if (select count(*) from public.articulos where owner = auth.uid() and situacion in ('activo','pausado')) >= 20 then
      raise exception 'Llegaste al máximo de 20 anuncios. Marca como vendido o borra alguno.';
    end if;
    if (select count(*) from public.articulos where owner = auth.uid() and creado > now() - interval '1 day') >= 20 then
      raise exception 'Publicaste muchos anuncios hoy. Intenta mañana.';
    end if;
    insert into public.articulos (owner, titulo, categoria, condicion, precio, estado, ciudad)
    values (auth.uid(), trim(p->>'titulo'), p->>'categoria', p->>'condicion', (p->>'precio')::numeric, p->>'estado', trim(p->>'ciudad'))
    returning id into nid;
  else
    select * into a from public.articulos where id = p_id and owner = auth.uid();
    if a.id is null then raise exception 'No encontramos ese anuncio en tu cuenta.'; end if;
    nid := a.id;
  end if;
  update public.articulos set
    titulo = trim(p->>'titulo'), categoria = p->>'categoria', condicion = p->>'condicion', precio = (p->>'precio')::numeric,
    negociable = coalesce((p->>'negociable')::boolean, false), envio = coalesce((p->>'envio')::boolean, false),
    disciplina = nullif(trim(p->>'disciplina'), ''), marca = nullif(trim(p->>'marca'), ''), talla = nullif(trim(p->>'talla'), ''),
    rodada = nullif(trim(p->>'rodada'), ''), descripcion = nullif(trim(p->>'descripcion'), ''), fotos = f,
    estado = p->>'estado', ciudad = trim(p->>'ciudad'), carrera_ref = nullif(p->>'carrera_ref', ''),
    -- un anuncio editado vuelve a poder ser ocultado por reportes
    revisado = false
  where id = nid;
  insert into public.articulos_privado (articulo_id, whatsapp, serie) values (nid, wa, nullif(trim(p->>'serie'), ''))
  on conflict (articulo_id) do update set whatsapp = excluded.whatsapp, serie = excluded.serie;
  return nid;
end $$;

-- El dueño no puede quitar "oculto" (lo pone Rueda México); admin sí. Reactivar renueva los 60 días.
create or replace function public.articulo_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.situacion is distinct from old.situacion and auth.uid() is not null and not public.es_admin()
     and coalesce(current_setting('rm.reporte', true), '') <> '1' then
    if old.situacion = 'oculto' or new.situacion = 'oculto' then
      raise exception 'Este anuncio está en revisión por Rueda México.';
    end if;
  end if;
  if new.situacion = 'activo' and new.owner = auth.uid() and (old.situacion <> 'activo' or old.renovado < now() - interval '1 day') then
    new.renovado := now();
  end if;
  return new;
end $$;
drop trigger if exists articulo_guard on public.articulos;
create trigger articulo_guard before update of situacion on public.articulos for each row execute function public.articulo_guard();

-- Quién vende: nombre corto, club y carreras corridas. Nunca CURP, apellidos completos ni teléfono.
create or replace function public.articulo_vendedor(p_id bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nombre', split_part(trim(c.nombre), ' ', 1) || coalesce(' ' || nullif(left(split_part(trim(c.nombre), ' ', 2), 1), '') || '.', ''),
    'club', c.club, 'desde', c.creado::date,
    'revisada', exists (select 1 from public.identidades d where d.cuenta = a.owner and d.estado = 'aprobada' and d.curp = upper(trim(c.curp)) and d.nombre = c.nombre),
    'vendidos', (select count(*) from public.articulos v where v.owner = a.owner and v.situacion = 'vendido'),
    'carreras', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'carrera', k.carrera, 'fecha', k.fecha) order by k.fecha desc), '[]'::jsonb)
      from (select distinct r.id, r.carrera, r.fecha from public.inscripciones i join public.carreras r on r.id = i.carrera_id
            where i.corredor_id = c.id and i.estado = 'pagada' and i.entregado and r.revision = 'publicada' and not r.demo
              and r.fecha <= (now() at time zone 'America/Mexico_City')::date
            order by r.fecha desc limit 5) k))
  from public.articulos a
  join lateral (select * from public.corredores x where x.cuenta = a.owner and x.titular order by x.creado limit 1) c on true
  where a.id = p_id and (a.situacion in ('activo','vendido') or a.owner = auth.uid() or public.es_admin())
$$;

-- WhatsApp del vendedor: solo con identidad aprobada, y máximo 30 vendedores distintos al día para que nadie junte teléfonos.
create or replace function public.articulo_contacto(p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare a public.articulos; wa text;
begin
  perform public.exige_cuenta();
  select * into a from public.articulos where id = p_id and situacion = 'activo';
  if a.id is null then raise exception 'Este artículo ya no está disponible.'; end if;
  if a.owner <> auth.uid() then
    perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
    if not exists (select 1 from public.articulos_contactos where articulo_id = p_id and usuario = auth.uid()) then
      if (select count(*) from public.articulos_contactos where usuario = auth.uid() and creado > now() - interval '1 day') >= 30 then
        raise exception 'Llegaste al máximo de contactos por hoy. Intenta mañana.';
      end if;
      insert into public.articulos_contactos (articulo_id, usuario) values (p_id, auth.uid());
    end if;
  end if;
  select whatsapp into wa from public.articulos_privado where articulo_id = p_id;
  return wa;
end $$;

-- Reportar. Con 3 personas distintas el anuncio se oculta hasta que un admin lo revise.
create or replace function public.reportar_articulo(p_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entra a tu cuenta para reportar.'; end if;
  if not exists (select 1 from public.articulos where id = p_id and situacion = 'activo') then raise exception 'Este artículo ya no está disponible.'; end if;
  insert into public.articulos_reportes (articulo_id, usuario, motivo) values (p_id, auth.uid(), left(trim(p_motivo), 500))
  on conflict (articulo_id, usuario) do update set motivo = excluded.motivo, creado = now();
  if (select count(*) from public.articulos_reportes where articulo_id = p_id) >= 3 then
    perform set_config('rm.reporte', '1', true);
    update public.articulos set situacion = 'oculto', nota_admin = 'Oculto por reportes, en revisión' where id = p_id and not revisado;
    perform set_config('rm.reporte', '', true);
  end if;
end $$;

-- Mis anuncios, con cuántas personas pidieron el contacto y la nota si está oculto.
create or replace function public.mis_articulos() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg((to_jsonb(a) - 'revisado') || jsonb_build_object('interesados', (select count(*) from public.articulos_contactos k where k.articulo_id = a.id)) order by a.creado desc), '[]'::jsonb)
  from public.articulos a where a.owner = auth.uid()
$$;

-- Administración: anuncios con reportes y ocultar/restaurar.
create or replace function public.tienda_admin() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo administradores.'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object(
      'vendedor', (select c.nombre from public.corredores c where c.cuenta = a.owner and c.titular order by c.creado limit 1),
      'whatsapp', p.whatsapp, 'serie', p.serie,
      'interesados', (select count(*) from public.articulos_contactos k where k.articulo_id = a.id),
      'reportes', (select coalesce(jsonb_agg(r.motivo order by r.creado desc), '[]'::jsonb) from public.articulos_reportes r where r.articulo_id = a.id)
    ) order by a.creado desc), '[]'::jsonb)
    from (select * from public.articulos order by creado desc limit 300) a left join public.articulos_privado p on p.articulo_id = a.id);
end $$;
create or replace function public.tienda_moderar(p_id bigint, p_ocultar boolean, p_nota text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo administradores.'; end if;
  update public.articulos set situacion = case when p_ocultar then 'oculto' else 'activo' end,
    nota_admin = case when p_ocultar then nullif(trim(p_nota), '') end, revisado = not p_ocultar where id = p_id;
end $$;

revoke all on function public.cuenta_falta(), public.mi_identidad(), public.exige_cuenta(), public.enviar_identidad(text, boolean), public.identidades_admin(), public.identidad_revisar(uuid, text, boolean, text), public.guardar_articulo(bigint, jsonb), public.articulo_contacto(bigint), public.reportar_articulo(bigint, text),
  public.mis_articulos(), public.tienda_admin(), public.tienda_moderar(bigint, boolean, text), public.articulo_vendedor(bigint) from public, anon;
grant execute on function public.mi_identidad(), public.enviar_identidad(text, boolean), public.identidades_admin(), public.identidad_revisar(uuid, text, boolean, text), public.guardar_articulo(bigint, jsonb), public.articulo_contacto(bigint), public.reportar_articulo(bigint, text),
  public.mis_articulos(), public.tienda_admin(), public.tienda_moderar(bigint, boolean, text) to authenticated;
grant execute on function public.articulo_vendedor(bigint) to anon, authenticated;

-- Para poder borrar del almacenamiento las fotos propias (Supabase exige poder verlas en la lista).
drop policy if exists "archivos_ver_propios" on storage.objects;
create policy "archivos_ver_propios" on storage.objects for select to authenticated
using (bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Comprobación: debe salir "Tienda lista".
select case when to_regclass('public.articulos') is not null and to_regclass('public.identidades') is not null
  and exists (select 1 from storage.buckets where id = 'identidades' and not public) then 'Tienda lista' else 'Falta algo' end as resultado;
