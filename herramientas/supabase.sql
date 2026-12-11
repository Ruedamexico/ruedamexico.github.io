-- Rueda México: organizadores y carreras publicadas por ellos.
-- Se corre una vez en Supabase > SQL Editor.

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  organizacion text,
  tipo text,
  whatsapp text,
  facebook text,
  instagram text,
  ciudad text,
  estado text,
  verificado boolean not null default false,
  es_admin boolean not null default false,
  nota_admin text,
  creado timestamptz not null default now()
);

create table if not exists public.carreras (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  revision text not null default 'en_revision' check (revision in ('borrador','en_revision','publicada','rechazada')),
  fecha date not null,
  carrera text not null,
  datos jsonb not null default '{}'::jsonb,
  verificado boolean not null default false,
  nota_admin text,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists carreras_pub on public.carreras (revision, fecha);
create index if not exists carreras_owner on public.carreras (owner);

alter table public.perfiles enable row level security;
alter table public.carreras enable row level security;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select es_admin from public.perfiles where id = auth.uid()), false)
$$;

-- Perfiles: cada quien el suyo; admin todos.
drop policy if exists perfil_ver on public.perfiles;
create policy perfil_ver on public.perfiles for select to authenticated using (id = auth.uid() or public.es_admin());
drop policy if exists perfil_crear on public.perfiles;
create policy perfil_crear on public.perfiles for insert to authenticated with check (id = auth.uid());
drop policy if exists perfil_editar on public.perfiles;
create policy perfil_editar on public.perfiles for update to authenticated using (id = auth.uid() or public.es_admin()) with check (id = auth.uid() or public.es_admin());

-- Un organizador no puede marcarse verificado ni admin a sí mismo.
create or replace function public.perfil_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() nulo = editor SQL o servidor (privilegiado)
  if auth.uid() is not null and not public.es_admin() then
    if tg_op = 'INSERT' then
      new.verificado := false; new.es_admin := false; new.nota_admin := null;
    else
      new.verificado := old.verificado; new.es_admin := old.es_admin; new.nota_admin := old.nota_admin;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists perfil_guard on public.perfiles;
create trigger perfil_guard before insert or update on public.perfiles for each row execute function public.perfil_guard();

-- Al verificar a un organizador, sus carreras quedan con sello.
create or replace function public.perfil_verifica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.verificado is distinct from old.verificado then
    update public.carreras set verificado = new.verificado where owner = new.id;
  end if;
  return new;
end $$;
drop trigger if exists perfil_verifica on public.perfiles;
create trigger perfil_verifica after update on public.perfiles for each row execute function public.perfil_verifica();

-- Carreras: el público ve las publicadas; el dueño las suyas; admin todas.
drop policy if exists carrera_publica on public.carreras;
create policy carrera_publica on public.carreras for select to anon, authenticated using (revision = 'publicada' or owner = auth.uid() or public.es_admin());
drop policy if exists carrera_crear on public.carreras;
create policy carrera_crear on public.carreras for insert to authenticated with check (owner = auth.uid());
drop policy if exists carrera_editar on public.carreras;
create policy carrera_editar on public.carreras for update to authenticated using (owner = auth.uid() or public.es_admin()) with check (owner = auth.uid() or public.es_admin());
drop policy if exists carrera_borrar on public.carreras;
create policy carrera_borrar on public.carreras for delete to authenticated using (owner = auth.uid() or public.es_admin());

-- Reglas de revisión: solo admin publica o rechaza. Un organizador verificado
-- edita su carrera publicada sin que se despublique; uno sin verificar vuelve a revisión.
create or replace function public.carrera_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v boolean;
begin
  new.actualizado := now();
  if public.es_admin() then return new; end if;
  select coalesce(verificado,false) into v from public.perfiles where id = auth.uid();
  new.verificado := coalesce(v,false);
  if tg_op = 'INSERT' then
    new.owner := auth.uid(); new.nota_admin := null;
    if new.revision not in ('borrador','en_revision') then new.revision := 'en_revision'; end if;
  else
    new.owner := old.owner; new.nota_admin := old.nota_admin;
    if new.revision = 'borrador' then null;
    elsif old.revision = 'publicada' and v then new.revision := 'publicada';
    else new.revision := 'en_revision';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists carrera_guard on public.carreras;
create trigger carrera_guard before insert or update on public.carreras for each row execute function public.carrera_guard();

grant usage on schema public to anon, authenticated;
grant select on public.carreras to anon;
grant select, insert, update, delete on public.carreras to authenticated;
grant select, insert, update on public.perfiles to authenticated;
grant execute on function public.es_admin() to anon, authenticated;

-- Archivos de organizadores (flyer, convocatoria, GPX): bucket público, cada quien sube a su carpeta <uid>/
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('archivos','archivos', true, 15728640,
 array['image/jpeg','image/png','image/webp','image/heic','application/pdf','application/gpx+xml','application/xml','text/xml','application/vnd.google-earth.kml+xml','application/vnd.google-earth.kmz','application/octet-stream'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "archivos_subir_propios" on storage.objects;
create policy "archivos_subir_propios" on storage.objects for insert to authenticated
with check (bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "archivos_borrar_propios" on storage.objects;
create policy "archivos_borrar_propios" on storage.objects for delete to authenticated
using (bucket_id = 'archivos' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin()));
