-- Instalacion completa de la base de Dazzan Technology.
-- ARCHIVO GENERADO por scripts/armar-instalacion.js: no editarlo a mano.
-- Cada migracion es idempotente, asi que este archivo se puede correr en una
-- base vacia o en una que ya tenga parte del esquema, y las veces que haga
-- falta. Despues: supabase/semillas/administrador.sql.

-- ===== 001_tablas.sql =====
-- 001: tablas del inventario y la facturacion.
-- Las reglas del negocio que la base puede hacer cumplir van como
-- restricciones: asi valen igual para el panel, para la API y para un error
-- humano en el editor SQL.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

create table if not exists public.categorias (
  id text primary key,
  nombre text not null,
  orden smallint not null unique
);

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  categoria_id text not null references public.categorias (id),
  nombre text not null check (length(trim(nombre)) > 0),
  marca text not null check (length(trim(marca)) > 0),
  -- RN-01
  condicion text not null check (condicion in ('usado', 'nuevo')),
  descripcion text not null default '',
  especificaciones jsonb not null default '{}'
    check (jsonb_typeof(especificaciones) = 'object'),
  -- RN-07 y RN-08: lempiras, con ISV ya incluido
  precio numeric(12, 2) not null check (precio >= 0),
  precio_anterior numeric(12, 2)
    check (precio_anterior is null or precio_anterior > precio),
  -- RN-06: existencias por modelo, nunca negativas
  stock integer not null default 0 check (stock >= 0),
  imagen text,
  creado_en timestamptz not null default now()
);

create index if not exists idx_productos_categoria on public.productos (categoria_id);
-- El catalogo publico solo consulta lo que tiene existencias (RN-17).
create index if not exists idx_productos_disponibles on public.productos (nombre) where stock > 0;

-- Una sola fila (id = 1): los datos del negocio que salen en la factura.
create table if not exists public.configuracion (
  id smallint primary key default 1 check (id = 1),
  razon_social text not null,
  nombre_comercial text not null,
  rtn text,
  direccion text not null,
  telefono text not null,
  instagram text,
  proxima_factura integer not null default 1 check (proxima_factura > 0),
  -- RN-16: se imprimen vacios mientras el contador no indique otra cosa
  cai text,
  rango_autorizado text,
  fecha_limite_emision date
);

create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  rol text not null default 'administrador' check (rol in ('administrador')),
  creado_en timestamptz not null default now()
);

create table if not exists public.facturas (
  id uuid primary key default gen_random_uuid(),
  -- RN-10: correlativo unico; una anulada conserva su numero
  numero integer not null unique check (numero > 0),
  emitida_en timestamptz not null default now(),
  emitida_por uuid not null references public.perfiles (id),
  -- RN-11: nombre obligatorio, RTN o identidad opcional
  cliente_nombre text not null check (length(trim(cliente_nombre)) > 0),
  cliente_identificacion text,
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  descuento_adicional numeric(12, 2) not null default 0 check (descuento_adicional >= 0),
  -- RN-08 y RN-13: sin ISV, puede ser cero, nunca negativo
  total numeric(12, 2) not null
    check (total >= 0 and total = subtotal - descuento_adicional),
  anulada boolean not null default false,
  anulada_en timestamptz,
  check (anulada = (anulada_en is not null))
);

create index if not exists idx_facturas_emitida_en on public.facturas (emitida_en desc);

create table if not exists public.factura_lineas (
  id uuid primary key default gen_random_uuid(),
  factura_id uuid not null references public.facturas (id),
  producto_id uuid not null references public.productos (id),
  cantidad integer not null check (cantidad > 0),
  -- Copia del producto al momento de vender: si mañana cambia el precio, la
  -- factura reimpresa sigue diciendo lo que se cobro.
  descripcion text not null,
  marca text not null,
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  -- RN-12
  numero_serie text,
  -- RN-13: puede llegar al 100% del importe, nunca pasarlo
  descuento numeric(12, 2) not null default 0
    check (descuento >= 0 and descuento <= precio_unitario * cantidad),
  importe numeric(12, 2) generated always as (precio_unitario * cantidad - descuento) stored
);

create index if not exists idx_factura_lineas_factura on public.factura_lineas (factura_id);
create index if not exists idx_factura_lineas_producto on public.factura_lineas (producto_id);

-- RN-20: una factura se puede pagar con varios metodos, cada uno con su monto.
create table if not exists public.factura_pagos (
  id uuid primary key default gen_random_uuid(),
  factura_id uuid not null references public.facturas (id),
  -- RN-14
  metodo text not null
    check (metodo in ('efectivo', 'tarjeta', 'transferencia', 'financiamiento')),
  monto numeric(12, 2) not null check (monto > 0),
  -- RN-23: un metodo no se repite en la misma factura
  unique (factura_id, metodo)
);

-- ===== 002_seguridad.sql =====
-- 002: quien puede ver y tocar cada tabla.
-- Las tablas no se exponen solas (se desactivo al crear el proyecto): cada
-- permiso se da aqui a proposito, y RLS filtra fila por fila encima de eso.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

create or replace function public.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'administrador'
  );
$$;

alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.configuracion enable row level security;
alter table public.perfiles enable row level security;
alter table public.facturas enable row level security;
alter table public.factura_lineas enable row level security;
alter table public.factura_pagos enable row level security;

grant usage on schema public to anon, authenticated;

grant select on public.categorias to anon, authenticated;
drop policy if exists categorias_lectura_publica on public.categorias;
create policy categorias_lectura_publica on public.categorias
  for select to anon, authenticated using (true);

-- RN-17: el publico ve solo lo que tiene existencias; el administrador ve
-- tambien lo agotado, como historial. Nadie borra productos (ADR-002).
grant select on public.productos to anon, authenticated;
grant insert, update on public.productos to authenticated;
drop policy if exists productos_lectura_publica on public.productos;
create policy productos_lectura_publica on public.productos
  for select to anon, authenticated using (stock > 0);
drop policy if exists productos_lectura_administrador on public.productos;
create policy productos_lectura_administrador on public.productos
  for select to authenticated using ((select public.es_administrador()));
drop policy if exists productos_alta_administrador on public.productos;
create policy productos_alta_administrador on public.productos
  for insert to authenticated with check ((select public.es_administrador()));
drop policy if exists productos_edicion_administrador on public.productos;
create policy productos_edicion_administrador on public.productos
  for update to authenticated
  using ((select public.es_administrador()))
  with check ((select public.es_administrador()));

grant select, update on public.configuracion to authenticated;
drop policy if exists configuracion_lectura_administrador on public.configuracion;
create policy configuracion_lectura_administrador on public.configuracion
  for select to authenticated using ((select public.es_administrador()));
drop policy if exists configuracion_edicion_administrador on public.configuracion;
create policy configuracion_edicion_administrador on public.configuracion
  for update to authenticated
  using ((select public.es_administrador()))
  with check ((select public.es_administrador()));

grant select on public.perfiles to authenticated;
drop policy if exists perfiles_lectura_propia on public.perfiles;
create policy perfiles_lectura_propia on public.perfiles
  for select to authenticated using (id = (select auth.uid()));

-- Las facturas solo se leen por la API. Se crean y se anulan unicamente con
-- las funciones de 003, que garantizan correlativo y existencias.
grant select on public.facturas, public.factura_lineas, public.factura_pagos to authenticated;
drop policy if exists facturas_lectura_administrador on public.facturas;
create policy facturas_lectura_administrador on public.facturas
  for select to authenticated using ((select public.es_administrador()));
drop policy if exists factura_lineas_lectura_administrador on public.factura_lineas;
create policy factura_lineas_lectura_administrador on public.factura_lineas
  for select to authenticated using ((select public.es_administrador()));
drop policy if exists factura_pagos_lectura_administrador on public.factura_pagos;
create policy factura_pagos_lectura_administrador on public.factura_pagos
  for select to authenticated using ((select public.es_administrador()));

-- ===== 003_facturacion.sql =====
-- 003: emitir y anular facturas.
-- Cada operacion corre completa o no corre: si falla una linea, no queda
-- factura a medias, no se gasta el numero y no se descuentan existencias.
-- Sus funciones las reemplaza la 007: correr siempre todas las migraciones
-- en orden (supabase/instalacion-completa.sql), nunca esta sola.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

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
  update public.configuracion set proxima_factura = numero_asignado + 1 where id = 1;

  insert into public.facturas (
    numero, emitida_por, cliente_nombre, cliente_identificacion,
    subtotal, descuento_adicional, total
  ) values (
    numero_asignado, auth.uid(), datos ->> 'cliente_nombre',
    nullif(trim(datos ->> 'cliente_identificacion'), ''),
    0, 0, 0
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
      factura_id, producto_id, cantidad, descripcion, marca,
      precio_unitario, numero_serie, descuento
    ) values (
      factura.id, producto.id, (linea ->> 'cantidad')::integer, producto.nombre,
      producto.marca, producto.precio, nullif(trim(linea ->> 'numero_serie'), ''),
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

-- RN-18: anular no devuelve el equipo al inventario.
create or replace function public.anular_factura(factura_id uuid)
returns public.facturas
language plpgsql
security definer
set search_path = ''
as $$
declare
  factura public.facturas;
begin
  if not public.es_administrador() then
    raise exception 'Solo el administrador puede anular' using errcode = '42501';
  end if;
  update public.facturas
  set anulada = true, anulada_en = now()
  where id = factura_id and not anulada
  returning * into factura;
  if factura.id is null then
    raise exception 'La factura no existe o ya estaba anulada' using errcode = 'P0002';
  end if;
  return factura;
end;
$$;

-- RF-30 permite cambiar el numero de la proxima factura, pero RN-10 prohibe
-- reutilizar uno: nunca puede quedar en un numero ya emitido.
create or replace function public.impedir_reutilizar_numero()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.proxima_factura <= (select coalesce(max(numero), 0) from public.facturas) then
    raise exception 'El numero % ya fue usado en una factura', new.proxima_factura
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists configuracion_sin_numeros_repetidos on public.configuracion;
create trigger configuracion_sin_numeros_repetidos
  before update of proxima_factura on public.configuracion
  for each row execute function public.impedir_reutilizar_numero();

revoke execute on function public.emitir_factura(jsonb) from public, anon;
revoke execute on function public.anular_factura(uuid) from public, anon;
grant execute on function public.emitir_factura(jsonb) to authenticated;
grant execute on function public.anular_factura(uuid) to authenticated;

-- ===== 004_datos_iniciales.sql =====
-- 004: datos que el sistema necesita para arrancar.
-- El inventario no va aqui: lo carga Julio desde el panel (RF-23).
-- Semillas: categorias y datos del negocio. El administrador va aparte, en
-- supabase/semillas/administrador.sql, porque su correo no va al repositorio.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

insert into public.categorias (id, nombre, orden) values
  ('laptops', 'Laptops', 1),
  ('escritorio', 'Computadoras de escritorio', 2),
  ('teclados', 'Teclados', 3),
  ('mouse', 'Mouse', 4),
  ('auriculares', 'Auriculares', 5)
-- Si ya estan, no se tocan: Julio pudo haberlas cambiado.
on conflict (id) do nothing;

-- Datos de la plantilla de factura del negocio. El numero de la proxima
-- factura arranca en 1: Julio escribe el suyo desde el panel y desde ahi el
-- sistema sigue solo (RF-30, DT-10).
-- Una sola fila (id = 1): si ya existe, se respeta lo que Julio guardo en el
-- panel. "where not exists" y no "on conflict": Postgres revisa las
-- restricciones de la fila antes de ver el conflicto, y la 009 ya no acepta
-- el Instagram sin https. Las migraciones 008 y 009 completan lo que falta.
insert into public.configuracion (
  razon_social, nombre_comercial, rtn, direccion, telefono, instagram
)
select
  'DAZZAN S. de R.L.',
  'Dazzan Technology',
  '05019024076200',
  'Barrio Guadalupe, 19 calle, a media cuadra de Av. Junior, local A, San Pedro Sula',
  '+504 3180-7243',
  'dazzantech'
where not exists (select 1 from public.configuracion where id = 1);

-- ===== 005_eliminar_productos.sql =====
-- 005: eliminar productos que nunca se vendieron (RN-32, ADR-002 revisada).
-- Un producto vendido no se puede borrar: factura_lineas lo referencia y la
-- llave foranea lo impide con el error 23503. El historial de ventas queda a
-- salvo sin escribir una regla aparte.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

grant delete on public.productos to authenticated;

drop policy if exists productos_borrado_administrador on public.productos;
create policy productos_borrado_administrador on public.productos
  for delete to authenticated using ((select public.es_administrador()));

-- ===== 006_fotos_productos.sql =====
-- 006: fotos de los productos (RF-33, RN-33).
-- Las fotos viven en Supabase Storage; la tabla guarda solo sus rutas, en
-- orden. La primera es la portada.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

-- La columna imagen nunca se uso: la reemplaza la lista de fotos.
alter table public.productos drop column if exists imagen;

-- RN-33: hasta 6 fotos. El limite tambien esta en el dominio; aqui queda
-- como respaldo ante una llamada directa a la API.
alter table public.productos
  add column if not exists fotos text[] not null default '{}' check (cardinality(fotos) <= 6);

-- Publico para leer: las fotos se ven en la tienda sin sesion. Solo JPEG y
-- hasta 1 MB, porque el panel las achica antes de subirlas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- Solo el administrador sube y borra. Storage pide permiso de lectura para
-- poder borrar, por eso tambien hay una politica de select.
drop policy if exists fotos_productos_lectura_administrador on storage.objects;
create policy fotos_productos_lectura_administrador on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and (select public.es_administrador()));
drop policy if exists fotos_productos_alta_administrador on storage.objects;
create policy fotos_productos_alta_administrador on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and (select public.es_administrador()));
drop policy if exists fotos_productos_borrado_administrador on storage.objects;
create policy fotos_productos_borrado_administrador on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and (select public.es_administrador()));

-- ===== 007_detalle_factura.sql =====
-- 007: la linea de la factura guarda tambien las especificaciones del
-- producto, como en la plantilla del negocio: "Descripción" lleva el detalle
-- (procesador, memoria, disco) y "Marca/Modelo" la marca y el nombre.
-- Es una copia al momento de vender, igual que el precio: si mañana se
-- corrige la ficha del producto, la factura reimpresa no cambia.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.factura_lineas
  add column if not exists detalle text not null default '';

-- Los valores de las especificaciones separados por " · ". jsonb ordena las
-- claves por su cuenta: el orden es estable, aunque no el de la ficha.
create or replace function public.detalle_de_especificaciones(especificaciones jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(valor, ' · '), '')
  from jsonb_each_text(coalesce(especificaciones, '{}'::jsonb)) as par(clave, valor)
  where trim(valor) <> '';
$$;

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
  update public.configuracion set proxima_factura = numero_asignado + 1 where id = 1;

  insert into public.facturas (
    numero, emitida_por, cliente_nombre, cliente_identificacion,
    subtotal, descuento_adicional, total
  ) values (
    numero_asignado, auth.uid(), datos ->> 'cliente_nombre',
    nullif(trim(datos ->> 'cliente_identificacion'), ''),
    0, 0, 0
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

-- ===== 008_correo_negocio.sql =====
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

-- ===== 009_contacto_tienda.sql =====
-- 009: el contacto de la tienda se edita desde el panel (RF-37, RN-41,
-- ADR-004). La tienda lo lee con contacto_publico(); el visitante no puede
-- leer la tabla configuracion.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble. Los
-- update solo llenan lo vacio, asi no pisan lo que Julio cambie en el panel.

alter table public.configuracion
  add column if not exists whatsapp text,
  add column if not exists enlace_mapa text,
  add column if not exists tiktok text,
  add column if not exists facebook text;

update public.configuracion set whatsapp = '31807243'
where id = 1 and whatsapp is null;
update public.configuracion set enlace_mapa = 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7'
where id = 1 and enlace_mapa is null;
update public.configuracion set tiktok = 'https://www.tiktok.com/@dazzan.technology'
where id = 1 and tiktok is null;
update public.configuracion set facebook = 'https://www.facebook.com/p/Dazzan-Tech-100092587683826/'
where id = 1 and facebook is null;

-- Antes se guardaba solo el usuario ("dazzantech"); RN-41 pide el enlace.
update public.configuracion
set instagram = 'https://www.instagram.com/' || ltrim(instagram, '@') || '/'
where id = 1 and instagram is not null and instagram !~ '^https://';

-- Defensa en la base: aunque alguien llame la API sin pasar por el panel, no
-- entra un WhatsApp mal escrito ni un enlace "javascript:".
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'configuracion_whatsapp_formato') then
    alter table public.configuracion
      add constraint configuracion_whatsapp_formato
      check (whatsapp is null or whatsapp ~ '^[0-9]{8}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'configuracion_enlaces_https') then
    alter table public.configuracion
      add constraint configuracion_enlaces_https
      check (
        coalesce(enlace_mapa, 'https://') ~ '^https://'
        and coalesce(instagram, 'https://') ~ '^https://'
        and coalesce(tiktok, 'https://') ~ '^https://'
        and coalesce(facebook, 'https://') ~ '^https://'
      );
  end if;
end;
$$;

-- security definer: corre con permisos del dueno y devuelve solo estas
-- columnas. El RTN, la razon social y el numero de factura no salen.
create or replace function public.contacto_publico()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'direccion', direccion,
    'whatsapp', whatsapp,
    'enlace_mapa', enlace_mapa,
    'instagram', instagram,
    'tiktok', tiktok,
    'facebook', facebook
  )
  from public.configuracion
  where id = 1;
$$;

revoke all on function public.contacto_publico() from public;
grant execute on function public.contacto_publico() to anon, authenticated;

-- Por si el proyecto tuviera permisos por defecto: el visitante nunca lee la
-- tabla directo.
revoke all on public.configuracion from anon;

-- ===== 010_emisor_en_factura.sql =====
-- 010: cada factura guarda los datos del emisor con que se emitio (RN-42).
-- Asi una reimpresion sale igual al original aunque despues cambien el RTN,
-- la razon social o la direccion en Datos del negocio (RF-30).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.facturas
  add column if not exists emisor jsonb;

-- Los mismos nombres de columna que configuracion: el panel los traduce con
-- la misma funcion.
create or replace function public.copia_del_emisor()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'razon_social', razon_social,
    'nombre_comercial', nombre_comercial,
    'rtn', rtn,
    'direccion', direccion,
    'telefono', telefono,
    'instagram', instagram,
    'correo', correo
  )
  from public.configuracion
  where id = 1;
$$;

-- Un disparador y no un cambio en emitir_factura: la funcion de facturar no
-- se toca y ninguna forma de crear una factura se puede saltar la copia.
create or replace function public.guardar_emisor_en_factura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.emisor := public.copia_del_emisor();
  return new;
end;
$$;

drop trigger if exists facturas_guardan_emisor on public.facturas;
create trigger facturas_guardan_emisor
  before insert on public.facturas
  for each row execute function public.guardar_emisor_en_factura();

-- Las facturas emitidas antes de esta migracion se llenan con los datos de
-- hoy: son los unicos que hay y no han cambiado desde entonces. Solo las
-- vacias, para no pisar copias ya guardadas si se vuelve a correr.
update public.facturas
set emisor = public.copia_del_emisor()
where emisor is null;

-- Nadie las llama por la API: solo el disparador y esta migracion.
revoke all on function public.copia_del_emisor() from public, anon, authenticated;
revoke all on function public.guardar_emisor_en_factura() from public, anon, authenticated;

-- ===== 011_factura_idempotente.sql =====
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

-- ===== 012_avisos.sql =====
-- 012: aviso por correo cuando un producto se agota (RN-45, ADR-005).
-- Aplico M7: productor-consumidor. La base anota el aviso (productor) en la
-- misma transaccion que baja las existencias; /api/avisos lo envia despues
-- (consumidor), fuera del camino de la venta.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

-- La cola. Si el producto se elimina (nunca vendido, RN-32), sus avisos se van con el.
create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  producto text not null,
  categoria text not null,
  factura_numero integer,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'enviado', 'fallido', 'revisado')),
  intentos integer not null default 0 check (intentos >= 0),
  proximo_intento timestamptz not null default now(),
  ultimo_error text,
  creado_en timestamptz not null default now(),
  enviado_en timestamptz
);

-- El consumidor busca pendientes cuyo turno ya llego.
create index if not exists idx_avisos_pendientes
  on public.avisos (proximo_intento) where estado = 'pendiente';

alter table public.avisos enable row level security;

-- Julio ve los avisos fallidos en el inventario y los marca como revisados.
-- Nadie los crea desde la API: solo el disparador.
drop policy if exists avisos_lectura_administrador on public.avisos;
create policy avisos_lectura_administrador on public.avisos
  for select to authenticated using (public.es_administrador());
drop policy if exists avisos_revision_administrador on public.avisos;
create policy avisos_revision_administrador on public.avisos
  for update to authenticated
  using (public.es_administrador() and estado = 'fallido')
  with check (estado = 'revisado');
revoke all on public.avisos from anon;
grant select, update (estado) on public.avisos to authenticated;

-- Productor: cuando las existencias pasan de 1 o mas a 0. Si vino de una
-- factura, sus lineas ya estan en esta transaccion (emitir_factura las
-- inserta antes de bajar las existencias) y now() es la hora de la factura.
create or replace function public.anotar_aviso_agotado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.avisos (producto_id, producto, categoria, factura_numero)
  select
    new.id,
    new.marca || ' ' || new.nombre,
    coalesce((select c.nombre from public.categorias as c where c.id = new.categoria_id), new.categoria_id),
    (select f.numero
     from public.factura_lineas as l
     join public.facturas as f on f.id = l.factura_id
     where l.producto_id = new.id and f.emitida_en = now()
     order by f.numero desc
     limit 1);
  return new;
end;
$$;

drop trigger if exists productos_avisan_agotado on public.productos;
create trigger productos_avisan_agotado
  after update of stock on public.productos
  for each row
  when (old.stock > 0 and new.stock = 0)
  execute function public.anotar_aviso_agotado();

-- Consumidor: toma hasta `limite` avisos pendientes y los reserva 10
-- minutos. "skip locked": si dos corridas llegan juntas, cada una toma
-- avisos distintos. Si el consumidor se cae, la reserva vence y el aviso se
-- vuelve a tomar; el correo no se duplica por la Idempotency-Key.
create or replace function public.tomar_avisos(limite integer default 20)
returns setof public.avisos
language sql
security definer
set search_path = ''
as $$
  update public.avisos
  set proximo_intento = now() + interval '10 minutes'
  where id in (
    select id from public.avisos
    where estado = 'pendiente' and proximo_intento <= now()
    order by creado_en
    limit limite
    for update skip locked
  )
  returning *;
$$;

-- Solo el consumidor (con la llave secreta del servidor) toma avisos.
revoke all on function public.tomar_avisos(integer) from public, anon, authenticated;
revoke all on function public.anotar_aviso_agotado() from public, anon, authenticated;

-- ===== 013_permisos_consumidor.sql =====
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

-- ===== 014_orden_especificaciones.sql =====
-- 014: las especificaciones guardan el orden en que se escribieron (RN-46).
-- jsonb reordena las claves a su manera (por largo): la ficha y la factura
-- podian mostrar la RAM antes que el CPU. json guarda el texto tal cual llega,
-- y el detalle de la factura sigue el orden fijo de las laptops.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'productos'
        and column_name = 'especificaciones') = 'jsonb' then
    alter table public.productos drop constraint if exists productos_especificaciones_check;
    alter table public.productos alter column especificaciones drop default;
    alter table public.productos
      alter column especificaciones type json using especificaciones::json;
    alter table public.productos alter column especificaciones set default '{}'::json;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'productos_especificaciones_objeto') then
    alter table public.productos
      add constraint productos_especificaciones_objeto
      check (json_typeof(especificaciones) = 'object');
  end if;
end;
$$;

-- Los valores separados por " · ": primero CPU, SO, RAM, Almacenamiento y
-- Pantalla; despues lo demas, en el orden en que Julio lo escribio.
create or replace function public.detalle_de_especificaciones(especificaciones json)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(valor, ' · ' order by
    coalesce(array_position(array['CPU', 'SO', 'RAM', 'Almacenamiento', 'Pantalla'], clave), 1000),
    posicion), '')
  from json_each_text(coalesce(especificaciones, '{}'::json)) with ordinality as par(clave, valor, posicion)
  where trim(valor) <> '';
$$;

-- La version para jsonb de la 007 ya no la usa nadie.
drop function if exists public.detalle_de_especificaciones(jsonb);

-- ===== 015_numero_cotizacion.sql =====
-- 015: numero correlativo de las cotizaciones para empresas (RF-39, RN-51).
-- Las cotizaciones no se guardan (RN-53, ADR-007): solo se guarda cual es el
-- proximo numero, junto al de las facturas, en la fila de configuracion.
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.configuracion
  add column if not exists proxima_cotizacion integer not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'configuracion_proxima_cotizacion_positiva') then
    alter table public.configuracion
      add constraint configuracion_proxima_cotizacion_positiva check (proxima_cotizacion > 0);
  end if;
end;
$$;

-- Toma el numero y deja listo el siguiente en una sola sentencia: el UPDATE
-- bloquea la fila, asi dos cotizaciones al mismo tiempo nunca reciben el
-- mismo numero. Un numero tomado no se devuelve aunque no se imprima (RN-51).
create or replace function public.tomar_numero_cotizacion()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero integer;
begin
  if not public.es_administrador() then
    raise exception 'Solo el administrador puede cotizar' using errcode = '42501';
  end if;
  update public.configuracion
  set proxima_cotizacion = proxima_cotizacion + 1
  where id = 1
  returning proxima_cotizacion - 1 into numero;
  return numero;
end;
$$;

revoke execute on function public.tomar_numero_cotizacion() from public, anon;
grant execute on function public.tomar_numero_cotizacion() to authenticated;

-- ===== 016_cuenta_demo.sql =====
-- 016: cuenta de demostracion de solo lectura para el profesor (RN-55).
-- Ve el panel como el administrador, pero la base le niega todo cambio y no
-- le muestra las facturas (traen nombres y RTN de clientes reales).
-- Idempotente: se puede correr mas de una vez sin error ni efecto doble.

alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('administrador', 'demo'));

create or replace function public.es_demo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'demo'
  );
$$;

revoke execute on function public.es_demo() from public, anon;
grant execute on function public.es_demo() to authenticated;

-- Solo politicas de LECTURA. Las de escritura siguen pidiendo es_administrador(),
-- asi que cualquier insert, update o delete de la demo se rechaza en la base.
drop policy if exists productos_lectura_demo on public.productos;
create policy productos_lectura_demo on public.productos
  for select to authenticated using ((select public.es_demo()));

drop policy if exists configuracion_lectura_demo on public.configuracion;
create policy configuracion_lectura_demo on public.configuracion
  for select to authenticated using ((select public.es_demo()));

-- La demo ve el numero que saldria, pero no lo gasta: el contador es de Julio.
create or replace function public.tomar_numero_cotizacion()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero integer;
begin
  if public.es_demo() then
    select proxima_cotizacion into numero from public.configuracion where id = 1;
    return numero;
  end if;
  if not public.es_administrador() then
    raise exception 'Solo el administrador puede cotizar' using errcode = '42501';
  end if;
  update public.configuracion
  set proxima_cotizacion = proxima_cotizacion + 1
  where id = 1
  returning proxima_cotizacion - 1 into numero;
  return numero;
end;
$$;

revoke execute on function public.tomar_numero_cotizacion() from public, anon;
grant execute on function public.tomar_numero_cotizacion() to authenticated;

-- ===== 017_factura_a_mano.sql =====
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
