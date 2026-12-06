-- Pruebas de la migracion 013: el consumidor (service_role) puede hacer
-- exactamente lo que necesita.

begin;
update public.productos set stock = 0 where id = '10000000-0000-0000-0000-000000000002';
set local role service_role;
select pg_temp.afirmar(
  (select count(*) from public.tomar_avisos(20)) = 1,
  'el consumidor toma avisos de la cola'
);
update public.avisos set estado = 'enviado', enviado_en = now() where estado = 'pendiente';
select pg_temp.afirmar(
  (select count(*) from public.avisos where estado = 'enviado') = 1,
  'el consumidor anota el resultado del envio'
);
select pg_temp.afirmar(
  (select correo from public.configuracion where id = 1) is not null,
  'el consumidor lee el correo de destino'
);
select pg_temp.afirmar_error('select rtn from public.configuracion', '42501',
  'el consumidor no lee mas de la configuracion que el correo');
select pg_temp.afirmar_error($$update public.productos set stock = 5$$, '42501',
  'el consumidor no puede tocar productos');
rollback;
