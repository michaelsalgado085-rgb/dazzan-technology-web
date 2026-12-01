-- Pruebas de la migracion 009 (RN-41, ADR-004).

select pg_temp.afirmar(
  (select whatsapp from public.configuracion where id = 1) = '31807243',
  'el WhatsApp queda con sus 8 digitos'
);
select pg_temp.afirmar(
  (select instagram from public.configuracion where id = 1) = 'https://www.instagram.com/dazzantech/',
  'el Instagram guardado como usuario pasa a enlace'
);

begin;
select pg_temp.como_visitante();
select pg_temp.afirmar(
  (select public.contacto_publico() ->> 'whatsapp') = '31807243',
  'el visitante lee el contacto con contacto_publico()'
);
select pg_temp.afirmar(
  (select public.contacto_publico()::jsonb ?| array['rtn', 'razon_social', 'proxima_factura']) is false,
  'contacto_publico() no devuelve el RTN, la razon social ni el numero de factura'
);
select pg_temp.afirmar_error(
  'select * from public.configuracion', '42501',
  'el visitante sigue sin poder leer la tabla configuracion'
);
rollback;

begin;
select pg_temp.afirmar_error(
  $$update public.configuracion set whatsapp = '504318' where id = 1$$, '23514',
  'la base rechaza un WhatsApp que no tiene 8 digitos'
);
rollback;

begin;
select pg_temp.afirmar_error(
  $$update public.configuracion set facebook = 'javascript:alert(1)' where id = 1$$, '23514',
  'la base rechaza un enlace que no empieza con https://'
);
rollback;

-- Un dato cambiado despues no se pisa al volver a correr la migracion.
begin;
update public.configuracion set whatsapp = '99998888', tiktok = null where id = 1;
\ir ../migraciones/009_contacto_tienda.sql
\ir ../migraciones/009_contacto_tienda.sql
select pg_temp.afirmar(
  (select whatsapp from public.configuracion where id = 1) = '99998888',
  'correr la 009 dos veces no pisa un WhatsApp cambiado (idempotente)'
);
rollback;
