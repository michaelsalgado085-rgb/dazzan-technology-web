-- Lista las fotos de Storage que ningun producto usa (fotos sueltas). Solo
-- lee: no borra nada. Aplico M7: medir antes de limpiar.
--
-- Como usarlo: pegarlo en el SQL Editor de Supabase y Run. Si devuelve
-- filas, se borran a mano en Storage -> productos, buscando cada nombre.
-- Desde diciembre de 2026 el panel borra las fotos recien subidas cuando un
-- producto no se guarda; las que aparezcan aqui son de antes, o de un borrado
-- que fallo por la red.

select o.name as foto, o.created_at as subida_en
from storage.objects as o
where o.bucket_id = 'productos'
  and not exists (
    select 1
    from public.productos as p, unnest(p.fotos) as direccion
    where direccion like '%/' || o.name
  )
order by o.created_at;
