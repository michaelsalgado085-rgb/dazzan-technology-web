-- Pruebas de la migracion 007: el detalle de especificaciones en la linea.

-- Correr la migracion otra vez no debe fallar (idempotente). Dentro de una
-- transaccion que se deshace: la 011 reemplaza emitir_factura, y volver a la
-- version de la 007 romperia las pruebas que siguen. Por lo mismo, en
-- Supabase se corren siempre todas las migraciones en orden.
begin;
\ir ../migraciones/007_detalle_factura.sql
rollback;

select pg_temp.afirmar(
  public.detalle_de_especificaciones('{"CPU": "Intel Core i7", "RAM": "16 GB"}') = 'Intel Core i7 · 16 GB',
  'el detalle junta los valores de las especificaciones'
);
select pg_temp.afirmar(
  public.detalle_de_especificaciones('{}') = '' and public.detalle_de_especificaciones(null) = '',
  'sin especificaciones el detalle queda vacio'
);
select pg_temp.afirmar(
  public.detalle_de_especificaciones('{"CPU": "Intel Core i5", "RAM": "  "}') = 'Intel Core i5',
  'un valor en blanco no deja separadores sueltos'
);

begin;
update public.productos
set especificaciones = '{"CPU": "Intel Core i5", "RAM": "16 GB"}'
where id = '10000000-0000-0000-0000-000000000001';
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000001", "cantidad": 1}]');
select pg_temp.afirmar(
  (select detalle from public.factura_lineas order by id desc limit 1) = 'Intel Core i5 · 16 GB',
  'al facturar, la linea copia el detalle del producto'
);
reset role;
update public.productos
set especificaciones = '{"CPU": "Intel Core i7"}'
where id = '10000000-0000-0000-0000-000000000001';
select pg_temp.afirmar(
  (select detalle from public.factura_lineas
   where producto_id = '10000000-0000-0000-0000-000000000001') = 'Intel Core i5 · 16 GB',
  'corregir la ficha despues no cambia la factura ya emitida'
);
rollback;
