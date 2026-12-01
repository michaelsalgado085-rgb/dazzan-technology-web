-- 010: cada factura guarda los datos del emisor con que se emitio (RN-42).
-- Asi una reimpresion sale igual al original aunque despues cambien el RTN,
-- la razon social o la direccion en Datos del negocio (RF-30).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.facturas
  add column if not exists emisor jsonb;

-- Los mismos nombres de columna que configuracion: el panel los traduce con
-- la misma funcion.
create or replace function public.copia_del_emisor()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'razon_social', razon_social,
    'nombre_comercial', nombre_comercial,
    'rtn', rtn,
    'direccion', direccion,
    'telefono', telefono,
    'instagram', instagram,
    'correo', correo
  )
  from public.configuracion
  where id = 1;
$$;

-- Un disparador y no un cambio en emitir_factura: la funcion de facturar no
-- se toca y ninguna forma de crear una factura se puede saltar la copia.
create or replace function public.guardar_emisor_en_factura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.emisor := public.copia_del_emisor();
  return new;
end;
$$;

drop trigger if exists facturas_guardan_emisor on public.facturas;
create trigger facturas_guardan_emisor
  before insert on public.facturas
  for each row execute function public.guardar_emisor_en_factura();

-- Las facturas emitidas antes de esta migracion se llenan con los datos de
-- hoy: son los unicos que hay y no han cambiado desde entonces. Solo las
-- vacias, para no pisar copias ya guardadas si se vuelve a correr.
update public.facturas
set emisor = public.copia_del_emisor()
where emisor is null;

-- Nadie las llama por la API: solo el disparador y esta migracion.
revoke all on function public.copia_del_emisor() from public, anon, authenticated;
revoke all on function public.guardar_emisor_en_factura() from public, anon, authenticated;
