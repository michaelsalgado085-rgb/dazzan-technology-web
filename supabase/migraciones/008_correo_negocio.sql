-- 008: el correo del negocio, que va al pie de la factura impresa en lugar
-- del Instagram (pedido del cliente el 29 de noviembre de 2026).
-- Solo la columna: el valor se pone a mano en Supabase, porque es el mismo
-- correo con el que se entra al panel y no se publica en el repositorio.
-- Idempotente: se puede correr mas de una vez sin error.

alter table public.configuracion
  add column if not exists correo text;
