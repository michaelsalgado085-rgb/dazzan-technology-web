-- 017: producto escrito a mano en la factura (RN-56), a pedido de Julio.
-- La linea no viene del inventario: no tiene producto, no descuenta
-- existencias y sus datos (marca, modelo, especificaciones y precio) los
-- escribe Julio. Impresa sale igual que las demas, porque la factura ya guarda
-- una copia de esos datos en cada linea (migracion 007).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.factura_lineas alter column producto_id drop not null;

-- Una linea sin producto tiene que traer todo lo que se imprime.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'factura_lineas_a_mano_completa') then
    alter table public.factura_lineas
      add constraint factura_lineas_a_mano_completa check (
        producto_id is not null
        or (trim(marca) <> '' and trim(descripcion) <> '' and trim(detalle) <> '' and precio_unitario > 0)
      );
  end if;
end;
$$;

-- La linea a mano, con mensajes para quien factura. El check de arriba es la
-- red de seguridad; esta funcion explica que falta.
create or replace function public.agregar_linea_a_mano(factura_id uuid, linea jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  marca text := trim(coalesce(linea ->> 'marca', ''));
  modelo text := trim(coalesce(linea ->> 'descripcion', ''));
  detalle text := trim(coalesce(linea ->> 'detalle', ''));
  precio numeric(12, 2) := coalesce(nullif(linea ->> 'precio_unitario', '')::numeric, 0);
begin
  if marca = '' or modelo = '' or detalle = '' then
    raise exception 'Escribe la marca, el modelo y las especificaciones del producto escrito a mano'
      using errcode = '23514';
  end if;
  if precio <= 0 then
    raise exception 'El precio de % debe ser mayor que cero', modelo using errcode = '23514';
  end if;
  insert into public.factura_lineas (
    factura_id, producto_id, cantidad, descripcion, marca, detalle,
    precio_unitario, numero_serie, descuento
  ) values (
    factura_id, null, (linea ->> 'cantidad')::integer, modelo, marca, detalle,
    precio, nullif(trim(linea ->> 'numero_serie'), ''),
    coalesce((linea ->> 'descuento')::numeric, 0)
  );
end;
$$;

-- Solo la llama emitir_factura, que ya reviso que quien factura es el
-- administrador: nadie la llama directo.
revoke all on function public.agregar_linea_a_mano(uuid, jsonb) from public, anon, authenticated;

-- Igual que en la 011, con la rama de la linea a mano. Misma firma: los
-- permisos de la 003 siguen valiendo.
create or replace function public.emitir_factura(datos jsonb)
returns public.facturas
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero_asignado integer;
  factura public.facturas;
  linea jsonb;
  producto public.productos;
  suma_importes numeric(12, 2) := 0;
  suma_pagos numeric(12, 2);
  clave uuid := nullif(datos ->> 'clave_idempotencia', '')::uuid;
  -- jsonb guarda las llaves ordenadas: los mismos datos dan el mismo texto.
  huella text := md5((datos - 'clave_idempotencia')::text);
begin
  if not public.es_administrador() then
    raise exception 'Solo el administrador puede facturar' using errcode = '42501';
  end if;
  -- RN-19
  if jsonb_typeof(datos -> 'lineas') <> 'array' or jsonb_array_length(datos -> 'lineas') = 0 then
    raise exception 'La factura necesita al menos un producto' using errcode = '23514';
  end if;

  -- Bloquear la fila evita que dos personas facturando a la vez reciban el
  -- mismo numero (RN-10).
  select proxima_factura into numero_asignado
  from public.configuracion where id = 1 for update;

  -- RN-43: la misma factura enviada otra vez. Se revisa despues del bloqueo:
  -- si dos envios llegan juntos, el segundo espera al primero y ya lo ve.
  if clave is not null then
    select * into factura from public.facturas where clave_idempotencia = clave;
    if found then
      if factura.huella_datos = huella then
        return factura;
      end if;
      raise exception 'La clave ya se uso con otros datos'
        using errcode = '23505', detail = factura.numero::text;
    end if;
  end if;

  update public.configuracion set proxima_factura = numero_asignado + 1 where id = 1;

  insert into public.facturas (
    numero, emitida_por, cliente_nombre, cliente_identificacion,
    subtotal, descuento_adicional, total, clave_idempotencia, huella_datos
  ) values (
    numero_asignado, auth.uid(), datos ->> 'cliente_nombre',
    nullif(trim(datos ->> 'cliente_identificacion'), ''),
    0, 0, 0, clave, huella
  ) returning * into factura;

  for linea in select * from jsonb_array_elements(datos -> 'lineas') loop
    if nullif(linea ->> 'producto_id', '') is null then
      perform public.agregar_linea_a_mano(factura.id, linea);
      continue;
    end if;
    -- El precio sale de la base, nunca del navegador.
    select * into producto from public.productos
    where id = (linea ->> 'producto_id')::uuid for update;
    if producto.id is null then
      raise exception 'El producto no existe' using errcode = '23503';
    end if;
    if producto.stock < (linea ->> 'cantidad')::integer then
      raise exception 'No hay existencias suficientes de %', producto.nombre
        using errcode = '23514';
    end if;

    insert into public.factura_lineas (
      factura_id, producto_id, cantidad, descripcion, marca, detalle,
      precio_unitario, numero_serie, descuento
    ) values (
      factura.id, producto.id, (linea ->> 'cantidad')::integer, producto.nombre,
      producto.marca, public.detalle_de_especificaciones(producto.especificaciones),
      producto.precio, nullif(trim(linea ->> 'numero_serie'), ''),
      coalesce((linea ->> 'descuento')::numeric, 0)
    );
    -- RF-27
    update public.productos
    set stock = stock - (linea ->> 'cantidad')::integer
    where id = producto.id;
  end loop;

  select sum(importe) into suma_importes
  from public.factura_lineas where factura_id = factura.id;

  -- RN-08 y RN-13: suma de importes menos el descuento adicional, sin ISV.
  update public.facturas
  set subtotal = suma_importes,
      descuento_adicional = coalesce((datos ->> 'descuento_adicional')::numeric, 0),
      total = suma_importes - coalesce((datos ->> 'descuento_adicional')::numeric, 0)
  where id = factura.id
  returning * into factura;

  insert into public.factura_pagos (factura_id, metodo, monto)
  select factura.id, pago ->> 'metodo', (pago ->> 'monto')::numeric
  from jsonb_array_elements(coalesce(datos -> 'pagos', '[]'::jsonb)) as pago;

  -- RN-21 y RN-22: lo pagado es exactamente el total. Con total cero no hay
  -- pagos, porque cada monto es mayor que cero.
  select coalesce(sum(monto), 0) into suma_pagos
  from public.factura_pagos where factura_id = factura.id;
  if suma_pagos <> factura.total then
    raise exception 'Los pagos suman % y el total es %', suma_pagos, factura.total
      using errcode = '23514';
  end if;

  return factura;
end;
$$;
