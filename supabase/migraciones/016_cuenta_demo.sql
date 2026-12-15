-- 016: cuenta de demostracion de solo lectura para el profesor (RN-55).
-- Ve el panel como el administrador, pero la base le niega todo cambio y no
-- le muestra las facturas (traen nombres y RTN de clientes reales).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('administrador', 'demo'));

create or replace function public.es_demo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'demo'
  );
$$;

revoke execute on function public.es_demo() from public, anon;
grant execute on function public.es_demo() to authenticated;

-- Solo politicas de LECTURA. Las de escritura siguen pidiendo es_administrador(),
-- asi que cualquier insert, update o delete de la demo se rechaza en la base.
drop policy if exists productos_lectura_demo on public.productos;
create policy productos_lectura_demo on public.productos
  for select to authenticated using ((select public.es_demo()));

drop policy if exists configuracion_lectura_demo on public.configuracion;
create policy configuracion_lectura_demo on public.configuracion
  for select to authenticated using ((select public.es_demo()));

-- La demo ve el numero que saldria, pero no lo gasta: el contador es de Julio.
create or replace function public.tomar_numero_cotizacion()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero integer;
begin
  if public.es_demo() then
    select proxima_cotizacion into numero from public.configuracion where id = 1;
    return numero;
  end if;
  if not public.es_administrador() then
    raise exception 'Solo el administrador puede cotizar' using errcode = '42501';
  end if;
  update public.configuracion
  set proxima_cotizacion = proxima_cotizacion + 1
  where id = 1
  returning proxima_cotizacion - 1 into numero;
  return numero;
end;
$$;

revoke execute on function public.tomar_numero_cotizacion() from public, anon;
grant execute on function public.tomar_numero_cotizacion() to authenticated;
