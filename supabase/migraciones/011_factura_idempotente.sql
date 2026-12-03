-- 011: una factura no se emite dos veces si el envio se repite (RN-43).
-- Aplico M7: operacion idempotente con clave de idempotencia. El panel manda
-- una clave unica por factura; si la misma clave llega otra vez (se cayo el
-- internet antes de la respuesta, o se toco dos veces "Emitir"), la base
-- devuelve la factura que ya existe: no gasta otro numero ni vuelve a
-- descontar existencias.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.facturas
  add column if not exists clave_idempotencia uuid,
  add column if not exists huella_datos text;

-- Unica: aunque dos envios iguales se cruzaran, la base solo acepta uno. Las
-- facturas viejas no tienen clave (null) y no chocan entre si.
create unique index if not exists idx_facturas_clave_idempotencia
  on public.facturas (clave_idempotencia);

-- Igual que en la 007, con la revision de la clave. Misma firma: los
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
