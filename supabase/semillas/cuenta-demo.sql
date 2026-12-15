-- Semilla: convierte un usuario de Supabase Auth en la cuenta DEMO de solo
-- lectura del profesor (RN-55, entregable 15). Idempotente.
--
-- Antes de correrla:
-- 1. En Supabase: Authentication -> Users -> Add user -> Create new user,
--    con "Auto Confirm User" marcado. Ahi se escriben el correo y la
--    contrasena de la demo. Nunca van al repositorio ni al chat.
-- 2. Cambiar abajo CORREO_DE_LA_DEMO por ese correo (sin subir el cambio).
--
-- Si el usuario ya tenia perfil, queda como demo: nunca se usa una cuenta
-- de administrador para esto.

insert into public.perfiles (id, nombre, rol)
select id, 'Profesor', 'demo'
from auth.users
where email = 'CORREO_DE_LA_DEMO'
on conflict (id) do update set rol = 'demo';

-- Tiene que devolver una fila con rol "demo".
select p.nombre, p.rol
from public.perfiles as p
join auth.users as u on u.id = p.id
where u.email = 'CORREO_DE_LA_DEMO';
