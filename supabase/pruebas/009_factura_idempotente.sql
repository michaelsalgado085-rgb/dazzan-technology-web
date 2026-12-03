-- Pruebas de la migracion 011 (RN-43): la misma factura enviada dos veces.
-- Kumara: L 1,150, 5 en existencia (001_utilidades.sql).

create function pg_temp.venta_con_clave(clave text, cantidad integer, cliente text default 'Cliente de prueba')
returns public.facturas
language sql
as $$
  select public.emitir_factura(jsonb_build_object(
    'clave_idempotencia', clave,
    'cliente_nombre', cliente,
    'descuento_adicional', 0,
    'lineas', jsonb_build_array(jsonb_build_object(
      'producto_id', '10000000-0000-0000-0000-000000000002', 'cantidad', cantidad)),
    'pagos', jsonb_build_array(jsonb_build_object('metodo', 'efectivo', 'monto', 1150 * cantidad))
  ));
$$;

begin;
select pg_temp.como_administrador();
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000001', 1);
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000001', 1);
select pg_temp.afirmar(
  (select count(*) from public.facturas) = 1,
  'la misma clave con los mismos datos no crea una segunda factura'
);
select pg_temp.afirmar(
  (select (pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000001', 1)).numero) = 1,
  'el reintento devuelve la factura que ya existe, con su numero'
);
select pg_temp.afirmar(
  (select stock from public.productos where id = '10000000-0000-0000-0000-000000000002') = 4,
  'el reintento no vuelve a descontar existencias'
);
select pg_temp.afirmar(
  (select proxima_factura from public.configuracion where id = 1) = 2,
  'el reintento no gasta otro numero'
);
rollback;

begin;
select pg_temp.como_administrador();
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000002', 1);
select pg_temp.afirmar_error(
  $$select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000002', 2)$$, '23505',
  'la misma clave con otros datos se rechaza (409 en la API)'
);
rollback;

begin;
select pg_temp.como_administrador();
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000003', 1);
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000004', 1);
select pg_temp.afirmar(
  (select count(*) from public.facturas) = 2,
  'claves distintas son facturas distintas'
);
rollback;

-- RN-43 regla 4: un intento que falla no guarda nada y no gasta la clave.
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error(
  $$select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000005', 9)$$, '23514',
  'sin existencias suficientes la factura falla'
);
select pg_temp.venta_con_clave('40000000-0000-0000-0000-000000000005', 1);
select pg_temp.afirmar(
  (select count(*) from public.facturas where clave_idempotencia = '40000000-0000-0000-0000-000000000005') = 1,
  'despues de un intento fallido, la misma clave emite la factura corregida'
);
rollback;

-- Sin clave (panel viejo en cache) se sigue emitiendo como antes.
begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.afirmar(
  (select count(*) from public.facturas where clave_idempotencia is null) = 2,
  'sin clave cada envio es una factura, como antes de la 011'
);
rollback;
