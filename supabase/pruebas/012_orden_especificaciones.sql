-- Pruebas de la migracion 014: las especificaciones guardan su orden (RN-46).

-- Correr la migracion otra vez no debe fallar (idempotente).
\ir ../migraciones/014_orden_especificaciones.sql

select pg_temp.afirmar(
  (select data_type from information_schema.columns
   where table_schema = 'public' and table_name = 'productos'
     and column_name = 'especificaciones') = 'json',
  'la columna guarda el texto tal cual llega'
);

begin;
update public.productos
set especificaciones = '{"CPU": "i7", "SO": "Windows 11", "Tarjeta grafica": "RTX 3050", "Teclado": "retroiluminado"}'
where id = '10000000-0000-0000-0000-000000000001';
select pg_temp.afirmar(
  (select string_agg(clave, ',') from public.productos,
     json_object_keys(especificaciones) as clave
   where id = '10000000-0000-0000-0000-000000000001') = 'CPU,SO,Tarjeta grafica,Teclado',
  'las claves salen en el orden en que se escribieron'
);
rollback;

select pg_temp.afirmar(
  public.detalle_de_especificaciones(
    '{"Pantalla": "14 pulgadas", "Color": "gris", "RAM": "16 GB", "CPU": "i7"}'
  ) = 'i7 · 16 GB · 14 pulgadas · gris',
  'el detalle de la factura va en el orden fijo y despues lo demas'
);
select pg_temp.afirmar(
  public.detalle_de_especificaciones('{"Teclado": "rgb", "Color": "negro"}') = 'rgb · negro',
  'sin datos de orden fijo se respeta el orden escrito'
);
select pg_temp.afirmar(
  not exists (select 1 from pg_proc where proname = 'detalle_de_especificaciones'
              and pg_get_function_identity_arguments(oid) like '%jsonb%'),
  'la version para jsonb ya no existe'
);
select pg_temp.afirmar_error(
  $$update public.productos set especificaciones = '[1, 2]' where id = '10000000-0000-0000-0000-000000000001'$$,
  '23514', 'las especificaciones tienen que ser un objeto'
);
