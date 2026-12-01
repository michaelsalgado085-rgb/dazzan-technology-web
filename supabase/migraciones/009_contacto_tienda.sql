-- 009: el contacto de la tienda se edita desde el panel (RF-37, RN-41,
-- ADR-004). La tienda lo lee con contacto_publico(); el visitante no puede
-- leer la tabla configuracion.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble. Los
-- update solo llenan lo vacio, asi no pisan lo que Julio cambie en el panel.

alter table public.configuracion
  add column if not exists whatsapp text,
  add column if not exists enlace_mapa text,
  add column if not exists tiktok text,
  add column if not exists facebook text;

update public.configuracion set whatsapp = '31807243'
where id = 1 and whatsapp is null;
update public.configuracion set enlace_mapa = 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7'
where id = 1 and enlace_mapa is null;
update public.configuracion set tiktok = 'https://www.tiktok.com/@dazzan.technology'
where id = 1 and tiktok is null;
update public.configuracion set facebook = 'https://www.facebook.com/p/Dazzan-Tech-100092587683826/'
where id = 1 and facebook is null;

-- Antes se guardaba solo el usuario ("dazzantech"); RN-41 pide el enlace.
update public.configuracion
set instagram = 'https://www.instagram.com/' || ltrim(instagram, '@') || '/'
where id = 1 and instagram is not null and instagram !~ '^https://';

-- Defensa en la base: aunque alguien llame la API sin pasar por el panel, no
-- entra un WhatsApp mal escrito ni un enlace "javascript:".
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'configuracion_whatsapp_formato') then
    alter table public.configuracion
      add constraint configuracion_whatsapp_formato
      check (whatsapp is null or whatsapp ~ '^[0-9]{8}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'configuracion_enlaces_https') then
    alter table public.configuracion
      add constraint configuracion_enlaces_https
      check (
        coalesce(enlace_mapa, 'https://') ~ '^https://'
        and coalesce(instagram, 'https://') ~ '^https://'
        and coalesce(tiktok, 'https://') ~ '^https://'
        and coalesce(facebook, 'https://') ~ '^https://'
      );
  end if;
end;
$$;

-- security definer: corre con permisos del dueno y devuelve solo estas
-- columnas. El RTN, la razon social y el numero de factura no salen.
create or replace function public.contacto_publico()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'direccion', direccion,
    'whatsapp', whatsapp,
    'enlace_mapa', enlace_mapa,
    'instagram', instagram,
    'tiktok', tiktok,
    'facebook', facebook
  )
  from public.configuracion
  where id = 1;
$$;

revoke all on function public.contacto_publico() from public;
grant execute on function public.contacto_publico() to anon, authenticated;

-- Por si el proyecto tuviera permisos por defecto: el visitante nunca lee la
-- tabla directo.
revoke all on public.configuracion from anon;
