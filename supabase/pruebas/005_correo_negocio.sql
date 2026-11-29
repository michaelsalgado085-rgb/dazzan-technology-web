-- Pruebas de la migracion 008.

select pg_temp.afirmar(
  (select correo from public.configuracion where id = 1) = 'dazzantech@gmail.com',
  'la configuracion tiene el correo del negocio'
);
select pg_temp.afirmar(
  (select razon_social from public.configuracion where id = 1) = 'DAZZAN, S. DE R.L.',
  'la razon social queda escrita como la usa el negocio'
);

-- Un valor cambiado despues no se pisa al volver a correr la migracion.
begin;
update public.configuracion set correo = 'otro@ejemplo.com' where id = 1;
\ir ../migraciones/008_correo_negocio.sql
select pg_temp.afirmar(
  (select correo from public.configuracion where id = 1) = 'otro@ejemplo.com',
  'correr la 008 otra vez no pisa un correo cambiado (idempotente)'
);
rollback;
