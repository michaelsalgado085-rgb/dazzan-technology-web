-- Pruebas del producto escrito a mano en la factura (RN-56). Reglas
-- confirmadas por Michael el 15 de diciembre de 2026, a pedido de Julio; se
-- suben ANTES de la implementacion. Productos del escenario (001): ThinkPad
-- 13,900 con 2 en existencia y Kumara 1,150 con 5.

-- Como en 012 a 014: se vuelve a correr la migracion para probar que es
-- idempotente, y porque 004 vuelve a correr la 007, que deja una version
-- anterior de emitir_factura().
\ir ../migraciones/017_factura_a_mano.sql

-- Una venta con un producto del inventario y uno escrito a mano.
create function pg_temp.venta_mixta(marca text, modelo text, detalle text, precio numeric)
returns public.facturas
language sql
as $$
  select public.emitir_factura(jsonb_build_object(
    'cliente_nombre', 'Cliente de prueba',
    'lineas', jsonb_build_array(
      jsonb_build_object('producto_id', '10000000-0000-0000-0000-000000000002', 'cantidad', 1),
      jsonb_build_object('producto_id', null, 'cantidad', 2, 'descuento', 100,
        'marca', marca, 'descripcion', modelo, 'detalle', detalle,
        'precio_unitario', precio, 'numero_serie', 'SN-77')),
    'pagos', jsonb_build_array(jsonb_build_object('metodo', 'efectivo', 'monto', 1150 + precio * 2 - 100))
  ));
$$;

-- 1. La linea a mano se guarda con todos sus datos y suma al total.
begin;
select pg_temp.como_administrador();
select pg_temp.venta_mixta('Acer', 'Monitor 24" 75Hz', 'Full HD · HDMI', 2990);
select pg_temp.afirmar(
  (select total from public.facturas order by numero desc limit 1) = 1150 + 2990 * 2 - 100,
  'la linea a mano suma al total'
);
select pg_temp.afirmar(
  exists (select 1 from public.factura_lineas
          where producto_id is null and marca = 'Acer' and descripcion = 'Monitor 24" 75Hz'
            and detalle = 'Full HD · HDMI' and precio_unitario = 2990 and cantidad = 2
            and descuento = 100 and numero_serie = 'SN-77'),
  'la linea a mano guarda marca, modelo, especificaciones, precio y serie'
);
rollback;

-- 2. No toca el inventario: solo baja el producto que si es del inventario.
begin;
select pg_temp.como_administrador();
select pg_temp.venta_mixta('Acer', 'Monitor 24" 75Hz', 'Full HD · HDMI', 2990);
reset role;
select pg_temp.afirmar(
  (select stock from public.productos where id = '10000000-0000-0000-0000-000000000002') = 4,
  'el producto del inventario baja una unidad'
);
select pg_temp.afirmar(
  (select stock from public.productos where id = '10000000-0000-0000-0000-000000000001') = 2,
  'los demas productos no cambian'
);
select pg_temp.afirmar(
  (select count(*) from public.productos) = 3,
  'el producto escrito a mano no se crea en el inventario'
);
rollback;

-- 3. Marca, modelo y especificaciones son obligatorios.
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error($$select pg_temp.venta_mixta('', 'Monitor', 'Full HD', 2990)$$, '23514', 'sin marca no se factura');
rollback;
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error($$select pg_temp.venta_mixta('Acer', '  ', 'Full HD', 2990)$$, '23514', 'sin modelo no se factura');
rollback;
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error($$select pg_temp.venta_mixta('Acer', 'Monitor', '', 2990)$$, '23514', 'sin especificaciones no se factura');
rollback;

-- 4. El precio lo escribe Julio y tiene que ser mayor que cero.
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error($$select pg_temp.venta_mixta('Acer', 'Monitor', 'Full HD', 0)$$, '23514', 'precio cero no se factura');
rollback;

-- 5. En una linea del inventario el precio sigue saliendo de la base: el que
-- mande el navegador se ignora.
begin;
select pg_temp.como_administrador();
select public.emitir_factura(jsonb_build_object(
  'cliente_nombre', 'Cliente de prueba',
  'lineas', jsonb_build_array(jsonb_build_object(
    'producto_id', '10000000-0000-0000-0000-000000000002', 'cantidad', 1, 'precio_unitario', 1)),
  'pagos', jsonb_build_array(jsonb_build_object('metodo', 'efectivo', 'monto', 1150))
));
select pg_temp.afirmar(
  (select precio_unitario from public.factura_lineas order by id limit 1) = 1150
  and not exists (select 1 from public.factura_lineas where precio_unitario = 1),
  'el precio de un producto del inventario no lo decide el navegador'
);
rollback;

-- 6. Una factura con linea a mano se anula igual que las demas.
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar(
  (public.anular_factura((pg_temp.venta_mixta('Acer', 'Monitor', 'Full HD', 2990)).id)).anulada,
  'la factura con linea a mano se anula'
);
rollback;
