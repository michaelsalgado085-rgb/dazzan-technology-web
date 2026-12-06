-- 013: permisos del consumidor de avisos (ADR-005).
-- El proyecto se creo con la exposicion automatica de tablas apagada: ni
-- siquiera service_role (la llave secreta que usa /api/avisos en Vercel)
-- recibe permisos solo. Sin esto Supabase respondia 403 al consumidor.
-- Minimo privilegio: solo lo que el consumidor usa.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

grant usage on schema public to service_role;

-- Tomar avisos de la cola.
grant execute on function public.tomar_avisos(integer) to service_role;

-- Anotar el resultado de cada envio.
grant select, update on public.avisos to service_role;

-- Leer a que correo se avisa (Datos del negocio).
grant select (id, correo) on public.configuracion to service_role;
