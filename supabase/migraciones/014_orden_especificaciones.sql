-- 014: las especificaciones guardan el orden en que se escribieron (RN-46).
-- jsonb reordena las claves a su manera (por largo): la ficha y la factura
-- podian mostrar la RAM antes que el CPU. json guarda el texto tal cual llega,
-- y el detalle de la factura sigue el orden fijo de las laptops.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'productos'
        and column_name = 'especificaciones') = 'jsonb' then
    alter table public.productos drop constraint if exists productos_especificaciones_check;
    alter table public.productos alter column especificaciones drop default;
    alter table public.productos
      alter column especificaciones type json using especificaciones::json;
    alter table public.productos alter column especificaciones set default '{}'::json;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'productos_especificaciones_objeto') then
    alter table public.productos
      add constraint productos_especificaciones_objeto
      check (json_typeof(especificaciones) = 'object');
  end if;
end;
$$;

-- Los valores separados por " · ": primero CPU, SO, RAM, Almacenamiento y
-- Pantalla; despues lo demas, en el orden en que Julio lo escribio.
create or replace function public.detalle_de_especificaciones(especificaciones json)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(valor, ' · ' order by
    coalesce(array_position(array['CPU', 'SO', 'RAM', 'Almacenamiento', 'Pantalla'], clave), 1000),
    posicion), '')
  from json_each_text(coalesce(especificaciones, '{}'::json)) with ordinality as par(clave, valor, posicion)
  where trim(valor) <> '';
$$;

-- La version para jsonb de la 007 ya no la usa nadie.
drop function if exists public.detalle_de_especificaciones(jsonb);
