-- 005: eliminar productos que nunca se vendieron (RN-32, ADR-002 revisada).
-- Un producto vendido no se puede borrar: factura_lineas lo referencia y la
-- llave foranea lo impide con el error 23503. El historial de ventas queda a
-- salvo sin escribir una regla aparte.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

grant delete on public.productos to authenticated;

drop policy if exists productos_borrado_administrador on public.productos;
create policy productos_borrado_administrador on public.productos
  for delete to authenticated using ((select public.es_administrador()));
