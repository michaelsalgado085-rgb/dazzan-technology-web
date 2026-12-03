-- 004: datos que el sistema necesita para arrancar.
-- El inventario no va aqui: lo carga Julio desde el panel (RF-23).
-- Semillas: categorias y datos del negocio. El administrador va aparte, en
-- supabase/semillas/administrador.sql, porque su correo no va al repositorio.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

insert into public.categorias (id, nombre, orden) values
  ('laptops', 'Laptops', 1),
  ('escritorio', 'Computadoras de escritorio', 2),
  ('teclados', 'Teclados', 3),
  ('mouse', 'Mouse', 4),
  ('auriculares', 'Auriculares', 5)
-- Si ya estan, no se tocan: Julio pudo haberlas cambiado.
on conflict (id) do nothing;

-- Datos de la plantilla de factura del negocio. El numero de la proxima
-- factura arranca en 1: Julio escribe el suyo desde el panel y desde ahi el
-- sistema sigue solo (RF-30, DT-10).
-- Una sola fila (id = 1): si ya existe, se respeta lo que Julio guardo en el
-- panel. "where not exists" y no "on conflict": Postgres revisa las
-- restricciones de la fila antes de ver el conflicto, y la 009 ya no acepta
-- el Instagram sin https. Las migraciones 008 y 009 completan lo que falta.
insert into public.configuracion (
  razon_social, nombre_comercial, rtn, direccion, telefono, instagram
)
select
  'DAZZAN S. de R.L.',
  'Dazzan Technology',
  '05019024076200',
  'Barrio Guadalupe, 19 calle, a media cuadra de Av. Junior, local A, San Pedro Sula',
  '+504 3180-7243',
  'dazzantech'
where not exists (select 1 from public.configuracion where id = 1);
