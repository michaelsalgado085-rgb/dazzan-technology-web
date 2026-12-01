-- Pruebas de la migracion 010 (RN-42). Usa pg_temp.venta de 003_facturacion.sql.

begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.afirmar(
  (select emisor ->> 'rtn' from public.facturas where numero = 1) = '05019024076200'
  and (select emisor ->> 'razon_social' from public.facturas where numero = 1) = 'DAZZAN, S. DE R.L.',
  'al emitir, la factura guarda una copia de los datos del emisor'
);
reset role;
update public.configuracion set direccion = 'Local nuevo', rtn = '99999999999999' where id = 1;
select pg_temp.afirmar(
  (select emisor ->> 'direccion' from public.facturas where numero = 1) <> 'Local nuevo'
  and (select emisor ->> 'rtn' from public.facturas where numero = 1) = '05019024076200',
  'cambiar los datos del negocio no cambia una factura ya emitida'
);
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.afirmar(
  (select emisor ->> 'direccion' from public.facturas where numero = 2) = 'Local nuevo',
  'la factura siguiente sale con los datos nuevos'
);
rollback;

begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error(
  'select public.copia_del_emisor()', '42501',
  'copia_del_emisor no se puede llamar desde la API'
);
rollback;

-- Una factura vieja sin copia se llena al correr la migracion; una con copia
-- no se pisa aunque se corra dos veces.
begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
reset role;
update public.facturas set emisor = null where numero = 1;
update public.configuracion set direccion = 'Local nuevo' where id = 1;
\ir ../migraciones/010_emisor_en_factura.sql
\ir ../migraciones/010_emisor_en_factura.sql
select pg_temp.afirmar(
  (select emisor ->> 'direccion' from public.facturas where numero = 1) = 'Local nuevo',
  'una factura sin copia se llena al correr la 010'
);
select pg_temp.afirmar(
  (select emisor ->> 'direccion' from public.facturas where numero = 2) <> 'Local nuevo',
  'correr la 010 dos veces no pisa la copia de una factura ya guardada (idempotente)'
);
rollback;
