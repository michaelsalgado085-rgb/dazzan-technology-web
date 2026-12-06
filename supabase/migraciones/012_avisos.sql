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
