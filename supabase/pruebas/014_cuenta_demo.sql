-- Pruebas de la cuenta demo (RN-55). Las reglas las defini yo, Michael; la IA
-- redacto el SQL y se subieron ANTES de pedir la implementacion: definen que
-- es "solo lectura".

-- Como en 012 y 013: se vuelve a correr la migracion para probar que es
-- idempotente. Ademas hace falta: 013 corre otra vez la 015, que deja la
-- version de tomar_numero_cotizacion() sin la rama de la demo.
\ir ../migraciones/016_cuenta_demo.sql

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000d');
insert into public.perfiles (id, nombre, rol)
  values ('00000000-0000-0000-0000-00000000000d', 'Profesor', 'demo');

create function pg_temp.como_demo()
returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
$$;

-- 1. La demo ve el catalogo.
begin;
select pg_temp.como_demo();
select pg_temp.afirmar((select count(*) from public.productos) = 3, 'la demo ve los productos');
rollback;

-- 2. La demo no ve las facturas.
begin;
select pg_temp.como_administrador();
select pg_temp.venta('[{"producto_id": "10000000-0000-0000-0000-000000000002", "cantidad": 1}]');
select pg_temp.como_demo();
select pg_temp.afirmar((select count(*) from public.facturas) = 0, 'la demo no ve las facturas');
rollback;

-- 3. La demo no puede crear productos.
begin;
select pg_temp.como_demo();
select pg_temp.afirmar_error(
  $$insert into public.productos (categoria_id, nombre, marca, condicion, precio, stock)
    values ('laptops', 'Prueba', 'Dell', 'usado', 100, 1)$$,
  '42501', 'la demo no puede crear productos');
rollback;

-- 4. La demo no cambia Datos del negocio.
begin;
select pg_temp.como_demo();
update public.configuracion set telefono = '00000000' where id = 1;
reset role;
select pg_temp.afirmar((select telefono from public.configuracion where id = 1) <> '00000000', 'la demo no cambia Datos del negocio');
rollback;

-- 5. La demo cotiza sin gastar el numero de Julio.
begin;
select pg_temp.como_demo();
select pg_temp.afirmar(public.tomar_numero_cotizacion() = public.tomar_numero_cotizacion(), 'imprimir dos veces da el mismo numero');
select pg_temp.afirmar(public.tomar_numero_cotizacion() = (select proxima_cotizacion from public.configuracion where id = 1), 'la demo no gasta el numero de Julio');
rollback;