-- Rueda México: seriales de organizadores (puntos propios, mínimo de fechas) y "Mis resultados" del corredor.
-- Se corre una vez en Supabase > SQL Editor (después de inscripciones.sql y corredores.sql). Se puede volver a correr.

-- Sal secreta para que la clave de cada corredor en resultados no revele su CURP.
create table if not exists public.rm_secreto (id int primary key default 1, sal text not null default md5(gen_random_uuid()::text));
insert into public.rm_secreto (id) values (1) on conflict do nothing;
alter table public.rm_secreto enable row level security;  -- sin políticas: nadie la lee desde la página
revoke all on public.rm_secreto from anon, authenticated;

-- Clave del corredor en cada resultado: la misma persona tiene la misma clave en todas las fechas del serial.
-- Si su número está inscrito con CURP, se usa el CURP; si no, el nombre.
alter table public.resultados add column if not exists clave text;
create or replace function public.res_clave() returns trigger
language plpgsql security definer set search_path = public as $$
declare cu text; s text;
begin
  select sal into s from public.rm_secreto where id = 1;
  if new.numero is not null then
    select upper(curp) into cu from public.inscripciones
      where carrera_id = new.carrera_id and numero = new.numero and curp is not null limit 1;
  end if;
  new.clave := left(md5(s || coalesce(cu, lower(regexp_replace(trim(new.nombre), '\s+', ' ', 'g')))), 16);
  return new;
end $$;
drop trigger if exists res_clave on public.resultados;
create trigger res_clave before insert or update of numero, nombre on public.resultados
  for each row execute function public.res_clave();
update public.resultados set nombre = nombre where clave is null;

-- Seriales que arma el organizador con sus carreras.
create table if not exists public.seriales_org (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  carreras bigint[] not null default '{}',
  puntos int[] not null default '{30,26,23,21,19,17,15,13,11,9,7,5}',
  puntos_resto int not null default 0,
  min_fechas int not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table public.seriales_org enable row level security;
drop policy if exists ser_ver on public.seriales_org;
create policy ser_ver on public.seriales_org for select to anon, authenticated using (true);
drop policy if exists ser_dueno on public.seriales_org;
create policy ser_dueno on public.seriales_org for all to authenticated
  using (owner = auth.uid() or public.es_admin()) with check (owner = auth.uid() or public.es_admin());
grant select on public.seriales_org to anon;
grant select, insert, update, delete on public.seriales_org to authenticated;

-- Mis resultados: los de mi cuenta (yo y mi familia), por número o por nombre.
create or replace function public.mis_resultados() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'carrera_id', c.id, 'carrera', c.carrera, 'fecha', c.fecha, 'nombre', i.nombre, 'corredor_id', i.corredor_id,
    'categoria', r.categoria, 'pos', r.pos, 'numero', r.numero, 'tiempo', r.tiempo, 'clave', r.clave,
    'de', (select count(*) from public.resultados r2 where r2.carrera_id = r.carrera_id and r2.categoria is not distinct from r.categoria),
    'seriales', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre)), '[]'::jsonb)
                 from public.seriales_org s where c.id = any(s.carreras))
  ) order by c.fecha desc), '[]'::jsonb)
  from public.inscripciones i
  join public.resultados r on r.carrera_id = i.carrera_id
    and (r.numero = i.numero or (r.numero is null and lower(trim(r.nombre)) = lower(trim(i.nombre))))
  join public.carreras c on c.id = i.carrera_id
  where i.cuenta = auth.uid() and i.estado <> 'cancelada'
$$;
revoke all on function public.mis_resultados() from public;
grant execute on function public.mis_resultados() to authenticated;
