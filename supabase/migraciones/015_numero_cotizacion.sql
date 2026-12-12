-- 015: numero correlativo de las cotizaciones para empresas (RF-39, RN-51).
-- Las cotizaciones no se guardan (RN-53, ADR-007): solo se guarda cual es el
-- proximo numero, junto al de las facturas, en la fila de configuracion.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.configuracion
  add column if not exists proxima_cotizacion integer not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'configuracion_proxima_cotizacion_positiva') then
    alter table public.configuracion
      add constraint configuracion_proxima_cotizacion_positiva check (proxima_cotizacion > 0);
  end if;
end;
$$;

-- Toma el numero y deja listo el siguiente en una sola sentencia: el UPDATE
-- bloquea la fila, asi dos cotizaciones al mismo tiempo nunca reciben el
-- mismo numero. Un numero tomado no se devuelve aunque no se imprima (RN-51).
create or replace function public.tomar_numero_cotizacion()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero integer;
begin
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
