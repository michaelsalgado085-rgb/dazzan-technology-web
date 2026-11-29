-- Pruebas de la migracion 008.

-- Correr la migracion otra vez no debe fallar (idempotente).
\ir ../migraciones/008_correo_negocio.sql

select pg_temp.afirmar(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'configuracion' and column_name = 'correo'
  ),
  'la configuracion tiene la columna del correo'
);
