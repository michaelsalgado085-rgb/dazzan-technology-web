-- Pruebas de la instalacion desde cero (modulo 7): todas las migraciones son
-- idempotentes y la semilla del administrador funciona.

-- Correr todas las migraciones otra vez sobre la base ya armada no debe
-- fallar ni duplicar datos.
begin;
\ir ../instalacion-completa.sql
\ir ../instalacion-completa.sql
select pg_temp.afirmar(
  (select count(*) from public.categorias) = 5,
  'correr la instalacion completa dos veces no duplica las categorias'
);
select pg_temp.afirmar(
  (select count(*) from public.configuracion) = 1,
  'correr la instalacion completa dos veces deja una sola fila de configuracion'
);
select pg_temp.afirmar(
  (select count(*) from pg_policies where schemaname = 'public') =
  (select count(distinct policyname) from pg_policies where schemaname = 'public'),
  'las politicas no se duplican al volver a correr las migraciones'
);
select pg_temp.afirmar(
  (select count(*) from storage.buckets where id = 'productos') = 1,
  'el bucket de fotos existe una sola vez'
);
rollback;

-- La semilla del administrador: da el permiso una sola vez aunque se corra dos.
begin;
insert into auth.users (id, email) values
  ('30000000-0000-0000-0000-000000000001', 'CORREO_DEL_ADMINISTRADOR');
\ir ../semillas/administrador.sql
\ir ../semillas/administrador.sql
select pg_temp.afirmar(
  (select count(*) from public.perfiles where id = '30000000-0000-0000-0000-000000000001') = 1,
  'la semilla del administrador crea un solo perfil aunque se corra dos veces'
);
rollback;
