-- Pruebas de la semilla del ambiente de prueba (supabase/semillas/prueba.sql).
-- Sin numero a proposito: no corre con las demas pruebas, sino en la base
-- que CI instala desde cero, despues de correr la semilla dos veces.

do $$
begin
  if (select count(*) from auth.users where email = 'profesor@dazzan.local') <> 1 then
    raise exception 'FALLO: la cuenta del profesor existe una sola vez';
  end if;
  if (select encrypted_password from auth.users where email = 'profesor@dazzan.local')
     <> extensions.crypt('Dazzan2026', (select encrypted_password from auth.users where email = 'profesor@dazzan.local')) then
    raise exception 'FALLO: la contrasena del profesor es Dazzan2026';
  end if;
  if (select count(*) from auth.identities where provider = 'email') <> 1 then
    raise exception 'FALLO: la cuenta tiene su identidad de correo, una sola vez';
  end if;
  if (select rol from public.perfiles where nombre = 'Profesor (prueba)') <> 'administrador' then
    raise exception 'FALLO: el profesor entra al panel como administrador';
  end if;
  if (select count(*) from public.productos) <> 13 then
    raise exception 'FALLO: hay 13 productos de ejemplo, sin duplicados';
  end if;
  if (select nombre_comercial from public.configuracion where id = 1) not like '%PRUEBA%' then
    raise exception 'FALLO: la factura dice que es de prueba';
  end if;
  raise notice 'ok: la semilla del ambiente de prueba';
end;
$$;
