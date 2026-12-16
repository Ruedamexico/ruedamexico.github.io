-- Rueda México: cuentas demo de organizador (para seriales que están probando la plataforma).
-- Sus carreras no salen en el calendario ni en el inicio; solo las ve quien tenga el enlace.
-- Pueden publicar sin revisión. Solo un admin marca o quita "demo".
-- Se corre una vez en Supabase > SQL Editor (después de supabase.sql). Se puede volver a correr.

alter table public.perfiles add column if not exists demo boolean not null default false;
alter table public.carreras add column if not exists demo boolean not null default false;

-- Un organizador no puede marcarse verificado, admin ni demo a sí mismo.
create or replace function public.perfil_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin() then
    if tg_op = 'INSERT' then
      new.verificado := false; new.es_admin := false; new.nota_admin := null; new.demo := false;
    else
      new.verificado := old.verificado; new.es_admin := old.es_admin; new.nota_admin := old.nota_admin; new.demo := old.demo;
    end if;
  end if;
  return new;
end $$;

-- Al verificar o marcar demo a un organizador, sus carreras lo heredan.
create or replace function public.perfil_verifica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.verificado is distinct from old.verificado then
    update public.carreras set verificado = new.verificado where owner = new.id;
  end if;
  if new.demo is distinct from old.demo then
    update public.carreras set demo = new.demo where owner = new.id;
  end if;
  return new;
end $$;

-- Reglas de revisión. Cuenta demo: publica sin revisión (no sale en el calendario).
create or replace function public.carrera_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v boolean; d boolean;
begin
  new.actualizado := now();
  if public.es_admin() then return new; end if;
  select coalesce(verificado,false), coalesce(demo,false) into v, d from public.perfiles where id = auth.uid();
  new.verificado := coalesce(v,false);
  new.demo := coalesce(d,false);
  if tg_op = 'INSERT' then
    new.owner := auth.uid(); new.nota_admin := null;
    if new.demo then
      if new.revision <> 'borrador' then new.revision := 'publicada'; end if;
    elsif new.revision not in ('borrador','en_revision') then new.revision := 'en_revision'; end if;
  else
    new.owner := old.owner; new.nota_admin := old.nota_admin;
    if new.revision = 'borrador' then null;
    elsif new.demo then new.revision := 'publicada';
    elsif old.revision = 'publicada' and v then new.revision := 'publicada';
    else new.revision := 'en_revision';
    end if;
  end if;
  return new;
end $$;
