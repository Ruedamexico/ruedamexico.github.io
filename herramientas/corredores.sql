-- Rueda México: cuenta del corredor (titular y familia), fotos privadas e inscripción con cuenta.
-- Se corre en Supabase > SQL Editor después de inscripciones.sql. Se puede volver a correr.

create table if not exists public.corredores (
  id uuid primary key default gen_random_uuid(),
  cuenta uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titular boolean not null default false,
  parentesco text,
  nombre text not null,
  curp text,
  nacimiento date,
  sexo text,
  club text,
  talla text,
  telefono text,
  ciudad text,
  estado text,
  emergencia_nombre text,
  emergencia_tel text,
  foto text,
  creado timestamptz not null default now(),
  unique (cuenta, curp)
);
create index if not exists corredores_cuenta on public.corredores (cuenta);
alter table public.corredores enable row level security;
drop policy if exists corr_propios on public.corredores;
create policy corr_propios on public.corredores for all to authenticated
  using (cuenta = auth.uid()) with check (cuenta = auth.uid());
grant select, insert, update, delete on public.corredores to authenticated;

alter table public.inscripciones add column if not exists cuenta uuid references auth.users(id) on delete set null;
alter table public.inscripciones add column if not exists corredor_id uuid references public.corredores(id) on delete set null;
alter table public.inscripciones add column if not exists curp text;
alter table public.inscripciones add column if not exists foto text;
alter table public.inscripciones add column if not exists emergencia text;
create index if not exists insc_cuenta on public.inscripciones (cuenta);

-- Inscribir con cuenta: p = [{"corredor_id": "...", "categoria": "..."}]. Devuelve [{nombre, codigo, nuevo}].
create or replace function public.inscribir_cuenta(p_carrera bigint, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg public.inscripcion_config; car public.carreras; c public.corredores; it jsonb; cod text; ya text; out jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'Entra a tu cuenta para inscribirte.'; end if;
  select * into car from public.carreras where id = p_carrera;
  select * into cfg from public.inscripcion_config where carrera_id = p_carrera;
  if car.id is null or car.revision <> 'publicada' or cfg.carrera_id is null or not cfg.abierta then
    raise exception 'La inscripción en línea de esta carrera está cerrada.';
  end if;
  if car.fecha < (now() at time zone 'America/Mexico_City')::date then raise exception 'Esta carrera ya pasó.'; end if;
  if jsonb_array_length(p) = 0 then raise exception 'Elige al menos a una persona.'; end if;
  for it in select * from jsonb_array_elements(p) loop
    select * into c from public.corredores where id = (it->>'corredor_id')::uuid and cuenta = auth.uid();
    if c.id is null then raise exception 'Esa persona no está en tu cuenta.'; end if;
    if array_length(cfg.categorias, 1) > 0 and not ((it->>'categoria') = any(cfg.categorias)) then
      raise exception 'Elige una categoría de la lista para %.', c.nombre;
    end if;
    select codigo into ya from public.inscripciones where carrera_id = p_carrera and corredor_id = c.id and estado <> 'cancelada' limit 1;
    if ya is not null then
      out := out || jsonb_build_object('nombre', c.nombre, 'codigo', ya, 'nuevo', false);
      continue;
    end if;
    insert into public.inscripciones (carrera_id, cuenta, corredor_id, nombre, curp, sexo, nacimiento, categoria, club, talla, telefono, ciudad, foto, emergencia, monto, origen)
    values (p_carrera, auth.uid(), c.id, c.nombre, c.curp, c.sexo, c.nacimiento, left(it->>'categoria', 80), c.club, c.talla,
            coalesce(c.telefono, (select telefono from public.corredores where cuenta = auth.uid() and titular limit 1)),
            c.ciudad, c.foto, nullif(concat_ws(' ', c.emergencia_nombre, c.emergencia_tel), ''), cfg.costo, 'en_linea')
    returning codigo into cod;
    out := out || jsonb_build_object('nombre', c.nombre, 'codigo', cod, 'nuevo', true);
  end loop;
  return out;
end $$;
revoke all on function public.inscribir_cuenta(bigint, jsonb) from public;
grant execute on function public.inscribir_cuenta(bigint, jsonb) to authenticated;

-- Mis inscripciones (de toda la familia).
create or replace function public.mis_inscripciones() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('codigo', i.codigo, 'nombre', i.nombre, 'categoria', i.categoria, 'numero', i.numero,
    'estado', i.estado, 'entregado', i.entregado, 'carrera_id', c.id, 'carrera', c.carrera, 'fecha', c.fecha, 'costo', i.monto) order by c.fecha desc), '[]'::jsonb)
  from public.inscripciones i join public.carreras c on c.id = i.carrera_id
  where i.cuenta = auth.uid()
$$;
grant execute on function public.mis_inscripciones() to authenticated;

-- Fotos: bucket privado. Cada cuenta en su carpeta <uid>/. El organizador ve la foto de quien se inscribió a su carrera.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.org_ve_foto(carpeta text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or exists(select 1 from public.inscripciones i join public.carreras c on c.id = i.carrera_id
    where i.cuenta::text = carpeta and c.owner = auth.uid())
$$;
grant execute on function public.org_ve_foto(text) to authenticated;

drop policy if exists "fotos_ver" on storage.objects;
create policy "fotos_ver" on storage.objects for select to authenticated
using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.org_ve_foto((storage.foldername(name))[1])));
drop policy if exists "fotos_subir" on storage.objects;
create policy "fotos_subir" on storage.objects for insert to authenticated
with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "fotos_cambiar" on storage.objects;
create policy "fotos_cambiar" on storage.objects for update to authenticated
using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "fotos_borrar" on storage.objects;
create policy "fotos_borrar" on storage.objects for delete to authenticated
using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
