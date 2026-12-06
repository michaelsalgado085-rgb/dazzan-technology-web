-- Pruebas de la migracion 012 (RN-45): el productor anota y el consumidor toma.
-- Kumara: 5 en existencia (001_utilidades.sql).

begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 5}]');
reset role;
select pg_temp.afirmar(
  (select count(*) from public.avisos where producto_id = '10000000-0000-0000-0000-000000000002') = 1,
  'vender las ultimas existencias anota un aviso'
);
select pg_temp.afirmar(
  (select factura_numero from public.avisos limit 1) = 1
  and (select estado from public.avisos limit 1) = 'pendiente',
  'el aviso queda pendiente y con el numero de la factura que lo agoto'
);
select pg_temp.afirmar(
  (select producto from public.avisos limit 1) = 'Redragon Kumara K552'
  and (select categoria from public.avisos limit 1) = 'Teclados',
  'el aviso dice que producto y de que categoria'
);
rollback;

begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 2}]');
reset role;
select pg_temp.afirmar(
  (select count(*) from public.avisos) = 0,
  'si quedan existencias no hay aviso'
);
rollback;

-- Si la factura falla, no queda aviso: misma transaccion.
begin;
select pg_temp.como_administrador();
select pg_temp.afirmar_error(
  $$select public.emitir_factura('{"cliente_nombre": "Ana", "descuento_adicional": 0,
    "lineas": [{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 5}],
    "pagos": [{"metodo": "efectivo", "monto": 1}]}'::jsonb)$$, '23514',
  'una factura con pagos que no cuadran falla'
);
reset role;
select pg_temp.afirmar(
  (select count(*) from public.avisos) = 0,
  'una factura que falla no deja aviso'
);
rollback;

-- Editar a 0 tambien avisa, sin numero de factura; reponer y agotar de nuevo avisa otra vez.
begin;
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
update public.productos set stock = 3 where id = '10000000-0000-0000-0000-000000000002';
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.afirmar(
  (select count(*) from public.avisos where factura_numero is null) = 2,
  'editar a 0 avisa; reponer y agotar otra vez avisa de nuevo; dejarlo en 0 no repite'
);
rollback;

-- El consumidor toma y reserva; una segunda corrida no toma los mismos.
begin;
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.afirmar(
  (select count(*) from public.tomar_avisos(20)) = 1,
  'tomar_avisos entrega los pendientes cuyo turno llego'
);
select pg_temp.afirmar(
  (select count(*) from public.tomar_avisos(20)) = 0,
  'un aviso reservado no se entrega otra vez mientras dura la reserva'
);
rollback;

-- Permisos: el administrador ve y marca revisado un fallido; nadie toma avisos desde la API.
begin;
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
update public.avisos set estado = 'fallido';
select pg_temp.como_administrador();
select pg_temp.afirmar_error('select * from public.tomar_avisos(20)', '42501',
  'el panel no puede tomar avisos de la cola');
update public.avisos set estado = 'revisado';
reset role;
select pg_temp.afirmar(
  (select estado from public.avisos limit 1) = 'revisado',
  'el administrador marca un aviso fallido como revisado'
);
rollback;

begin;
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.como_administrador();
update public.avisos set estado = 'enviado';
reset role;
select pg_temp.afirmar(
  (select estado from public.avisos limit 1) = 'pendiente',
  'el administrador no puede cambiar un aviso que no fallo'
);
select pg_temp.como_visitante();
select pg_temp.afirmar_error('select * from public.avisos', '42501',
  'el visitante no ve la cola de avisos');
rollback;
