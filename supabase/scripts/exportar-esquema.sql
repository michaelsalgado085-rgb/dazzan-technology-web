-- Exporta el esquema REAL de la base a JSON para docs/db-export.json
-- (entregable "Modelo de datos exportado"). Solo lee: no cambia nada, se
-- puede correr cuantas veces se quiera.
--
-- Como usarlo: pegarlo en el SQL Editor de Supabase, Run, copiar la unica
-- celda que devuelve y guardarla como docs/db-export.json. Se usa json y no
-- jsonb para que las llaves salgan en el orden del formato pedido.

with tablas as (
  select c.oid, c.relname as nombre
  from pg_class as c
  join pg_namespace as n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
columnas as (
  select
    t.nombre,
    json_agg(
      json_strip_nulls(json_build_object(
        'nombre', a.attname,
        'tipo', format_type(a.atttypid, a.atttypmod),
        -- Solo las llaves primarias llevan "pk", como en el formato pedido.
        'pk', case when exists (
          select 1 from pg_index as i
          where i.indrelid = t.oid and i.indisprimary and a.attnum = any (i.indkey)
        ) then true end,
        'nulo', not a.attnotnull
      ))
      order by a.attnum
    ) as lista
  from tablas as t
  join pg_attribute as a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
  group by t.nombre
),
indices as (
  select t.nombre, json_agg(ic.relname::text order by ic.relname) as lista
  from tablas as t
  join pg_index as i on i.indrelid = t.oid
  join pg_class as ic on ic.oid = i.indexrelid
  group by t.nombre
),
relaciones as (
  select
    t.nombre,
    json_agg(
      json_build_object(
        'columna', a.attname,
        -- Otra tabla del mismo esquema va como "tabla.columna"; una de otro
        -- esquema (auth.users) lleva el esquema delante.
        'referencia', case when rn.nspname = 'public' then '' else rn.nspname || '.' end
          || rc.relname || '.' || ra.attname
      )
      order by a.attname
    ) as lista
  from tablas as t
  join pg_constraint as fk on fk.conrelid = t.oid and fk.contype = 'f'
  join pg_attribute as a on a.attrelid = t.oid and a.attnum = fk.conkey[1]
  join pg_class as rc on rc.oid = fk.confrelid
  join pg_namespace as rn on rn.oid = rc.relnamespace
  join pg_attribute as ra on ra.attrelid = rc.oid and ra.attnum = fk.confkey[1]
  group by t.nombre
),
politicas as (
  select tablename::text as nombre, json_agg(policyname::text order by policyname) as lista
  from pg_policies
  where schemaname = 'public'
  group by tablename
)
select json_build_object(
  'generado_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'motor', 'postgres',
  'tablas', (
    select json_agg(
      json_build_object(
        'nombre', t.nombre,
        -- Conteo exacto, no la estimacion de las estadisticas.
        'filas', (xpath('/row/c/text()', query_to_xml(
          format('select count(*) as c from public.%I', t.nombre), false, true, ''
        )))[1]::text::integer,
        'columnas', coalesce(c.lista, '[]'::json),
        'indices', coalesce(i.lista, '[]'::json),
        'relaciones', coalesce(r.lista, '[]'::json),
        'politicas_rls', coalesce(p.lista, '[]'::json)
      )
      order by t.nombre
    )
    from tablas as t
    left join columnas as c on c.nombre = t.nombre
    left join indices as i on i.nombre = t.nombre
    left join relaciones as r on r.nombre = t.nombre
    left join politicas as p on p.nombre = t.nombre
  )
) as db_export;
