-- 008: el correo del negocio, que va al pie de la factura impresa en lugar
-- del Instagram, y la razon social escrita como la usa el negocio (pedido
-- del cliente el 29 de noviembre de 2026).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.
-- Los update solo tocan el valor anterior: si despues se cambia desde el
-- panel (RF-30), volver a correr esta migracion no lo pisa.

alter table public.configuracion
  add column if not exists correo text;

update public.configuracion
set correo = 'dazzantech@gmail.com'
where id = 1 and correo is null;

update public.configuracion
set razon_social = 'DAZZAN, S. DE R.L.'
where id = 1 and razon_social = 'DAZZAN S. de R.L.';
