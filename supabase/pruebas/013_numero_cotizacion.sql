-- Pruebas de la migracion 015: numero correlativo de las cotizaciones.

-- Correr la migracion otra vez no debe fallar (idempotente).
\ir ../migraciones/015_numero_cotizacion.sql

begin;
select pg_temp.como_administrador();
select pg_temp.afirmar(public.tomar_numero_cotizacion() = 1, 'la primera cotizacion es la 1');
select pg_temp.afirmar(public.tomar_numero_cotizacion() = 2, 'la siguiente es la 2: un numero no se repite');
select pg_temp.afirmar(
  (select proxima_cotizacion from public.configuracion where id = 1) = 3,
  'queda listo el siguiente numero'
);
rollback;

-- RN-54: Julio elige desde donde siguen, y puede bajarlo (no es documento fiscal).
begin;
select pg_temp.como_administrador();
update public.configuracion set proxima_cotizacion = 50 where id = 1;
update public.configuracion set proxima_cotizacion = 7 where id = 1;
select pg_temp.afirmar(public.tomar_numero_cotizacion() = 7, 'el administrador elige el numero, aunque sea menor');
rollback;

begin;
select pg_temp.como_visitante();
select pg_temp.afirmar_error('select public.tomar_numero_cotizacion()', '42501',
  'un visitante no puede tomar numeros de cotizacion');
rollback;

begin;
select pg_temp.como_usuario_sin_rol();
select pg_temp.afirmar_error('select public.tomar_numero_cotizacion()', '42501',
  'una cuenta que no es administrador tampoco');
rollback;

select pg_temp.afirmar_error(
  'update public.configuracion set proxima_cotizacion = 0 where id = 1', '23514',
  'el proximo numero siempre es positivo'
);
