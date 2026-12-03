-- Semilla: da permiso de administrador a un usuario de Supabase Auth.
-- Idempotente: correrla otra vez no duplica nada.
--
-- Antes de correrla:
-- 1. En Supabase: Authentication -> Users -> Add user -> Create new user.
--    Ahi se escriben el correo y la contrasena. Nunca van al repositorio.
-- 2. Cambiar abajo CORREO_DEL_ADMINISTRADOR por ese correo (sin subir el
--    cambio) y cambiar el nombre si se quiere.

insert into public.perfiles (id, nombre)
select id, 'Administrador'
from auth.users
where email = 'CORREO_DEL_ADMINISTRADOR'
on conflict (id) do nothing;

-- Si no devuelve una fila, el correo no coincide con ningun usuario de Auth.
select p.nombre, p.rol
from public.perfiles as p
join auth.users as u on u.id = p.id
where u.email = 'CORREO_DEL_ADMINISTRADOR';
