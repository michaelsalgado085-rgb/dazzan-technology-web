-- Semilla del AMBIENTE DE PRUEBA (Docker). Solo para la base local que
-- levanta `npm run docker:subir`. NUNCA se corre en la base real de Supabase:
-- si la base tiene usuarios que no son de prueba, se detiene sin tocar nada.
--
-- Crea la cuenta del profesor (RF-31), que solo existe en esta base local:
--   correo:     profesor@dazzan.local
--   contrasena: Dazzan2026
-- y los 13 productos del catalogo de respaldo (data/productos.json), sin fotos.
-- Idempotente: correrla otra vez no duplica nada.

do $$
begin
  if exists (select 1 from auth.users where email not like '%@dazzan.local') then
    raise exception 'Esta semilla es solo para el ambiente de prueba: la base tiene usuarios reales.';
  end if;
end;
$$;

-- La cuenta, como la crea Supabase Auth. Los tokens van vacios y no nulos:
-- Auth no acepta nulos en esas columnas al iniciar sesion.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000001',
  'authenticated', 'authenticated', 'profesor@dazzan.local',
  extensions.crypt('Dazzan2026', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
  '', '', '', ''
where not exists (select 1 from auth.users where email = 'profesor@dazzan.local');

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id,
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users
where email = 'profesor@dazzan.local'
  and not exists (select 1 from auth.identities where provider = 'email' and provider_id = auth.users.id::text);

insert into public.perfiles (id, nombre)
select id, 'Profesor (prueba)'
from auth.users
where email = 'profesor@dazzan.local'
on conflict (id) do nothing;

-- La factura impresa dice que es de prueba, para no confundirla con una real:
-- lo que imprime del emisor es la razon social. El correo de los avisos va a
-- la cuenta de prueba: aqui no se envian.
update public.configuracion
set razon_social = 'DAZZAN S. de R.L. (PRUEBA)',
    nombre_comercial = 'Dazzan Technology (PRUEBA)',
    correo = 'profesor@dazzan.local'
where id = 1;

insert into public.productos (
  id, categoria_id, nombre, marca, condicion, descripcion, especificaciones,
  precio, precio_anterior, stock
) values
  ('20000000-0000-0000-0000-000000000001', 'laptops', 'MacBook Pro 14 M1 Pro', 'Apple', 'usado',
   'Equipo de gama alta en excelente estado estetico, bateria con 92% de salud.',
   '{"CPU": "Apple M1 Pro 8 nucleos", "SO": "macOS Sonoma", "RAM": "16 GB unificada", "Almacenamiento": "512 GB SSD", "Pantalla": "14.2 pulgadas Liquid Retina XDR"}', 32500, 36000, 2),
  ('20000000-0000-0000-0000-000000000002', 'laptops', 'ThinkPad T480s', 'Lenovo', 'usado',
   'Laptop empresarial robusta, teclado retroiluminado, ideal para oficina y estudio.',
   '{"CPU": "Intel Core i5-8350U", "SO": "Windows 11 Pro", "RAM": "16 GB DDR4", "Almacenamiento": "256 GB SSD NVMe", "Pantalla": "14 pulgadas Full HD IPS"}', 13800, null, 4),
  ('20000000-0000-0000-0000-000000000003', 'laptops', 'Dell Latitude 5420', 'Dell', 'usado',
   'Generacion reciente, chasis sin detalles, lista para trabajo pesado de oficina.',
   '{"CPU": "Intel Core i7-1165G7", "SO": "Windows 11 Pro", "RAM": "16 GB DDR4", "Almacenamiento": "512 GB SSD NVMe", "Pantalla": "14 pulgadas Full HD"}', 16900, null, 3),
  ('20000000-0000-0000-0000-000000000004', 'laptops', 'HP EliteBook 840 G6', 'HP', 'usado',
   'Opcion economica confiable para estudiantes. Ligera y con buena autonomia.',
   '{"CPU": "Intel Core i5-8265U", "SO": "Windows 11 Pro", "RAM": "8 GB DDR4", "Almacenamiento": "256 GB SSD", "Pantalla": "14 pulgadas Full HD"}', 11500, 13200, 5),
  ('20000000-0000-0000-0000-000000000005', 'escritorio', 'OptiPlex 7070 Micro', 'Dell', 'usado',
   'Mini PC de escritorio. Ocupa poco espacio y consume poca energia.',
   '{"Procesador": "Intel Core i5-9500T", "Memoria": "16 GB DDR4", "Almacenamiento": "512 GB SSD", "Puertos": "4x USB 3.1, HDMI, DisplayPort", "Sistema": "Windows 11 Pro"}', 9800, null, 6),
  ('20000000-0000-0000-0000-000000000006', 'escritorio', 'Torre Gamer Ryzen 5 + RTX 3060', 'Ensamblada', 'usado',
   'Torre armada para juegos en 1080p alto. Incluye enfriamiento por aire y gabinete con vidrio templado.',
   '{"Procesador": "AMD Ryzen 5 5600X", "Memoria": "16 GB DDR4 3200 MHz", "Grafica": "NVIDIA RTX 3060 12 GB", "Almacenamiento": "1 TB SSD NVMe", "Fuente": "650W 80 Plus Bronze"}', 28500, null, 1),
  ('20000000-0000-0000-0000-000000000007', 'escritorio', 'HP ProDesk 600 G5 SFF', 'HP', 'usado',
   'Equipo de oficina en formato compacto. Probado y con sistema limpio instalado.',
   '{"Procesador": "Intel Core i5-9400", "Memoria": "8 GB DDR4", "Almacenamiento": "256 GB SSD", "Puertos": "6x USB, VGA, DisplayPort", "Sistema": "Windows 11 Pro"}', 8200, null, 4),
  ('20000000-0000-0000-0000-000000000008', 'teclados', 'Teclado mecanico RK61 inalambrico', 'Royal Kludge', 'nuevo',
   'Teclado compacto 60% con switches rojos, conexion Bluetooth y por cable.',
   '{"Formato": "60 por ciento", "Switches": "Rojos lineales", "Conexion": "Bluetooth 5.0 y USB-C", "Iluminacion": "RGB"}', 1450, null, 8),
  ('20000000-0000-0000-0000-000000000009', 'teclados', 'Teclado membrana Logitech K120', 'Logitech', 'nuevo',
   'Teclado estandar en espanol con distribucion completa. Resistente a salpicaduras.',
   '{"Formato": "Completo con teclado numerico", "Distribucion": "Espanol latinoamericano", "Conexion": "USB", "Resistencia": "Salpicaduras"}', 390, null, 15),
  ('20000000-0000-0000-0000-000000000010', 'mouse', 'Mouse Logitech G203 Lightsync', 'Logitech', 'nuevo',
   'Mouse para juegos con sensor de 8000 DPI e iluminacion personalizable.',
   '{"Sensor": "8000 DPI ajustable", "Botones": "6 programables", "Conexion": "USB con cable", "Iluminacion": "RGB Lightsync"}', 760, null, 10),
  ('20000000-0000-0000-0000-000000000011', 'mouse', 'Mouse inalambrico Logitech M170', 'Logitech', 'nuevo',
   'Mouse inalambrico compacto con receptor USB y hasta 12 meses de bateria.',
   '{"Sensor": "1000 DPI optico", "Conexion": "Inalambrico 2.4 GHz", "Bateria": "Hasta 12 meses", "Compatibilidad": "Windows, macOS, Linux"}', 340, null, 2),
  ('20000000-0000-0000-0000-000000000012', 'auriculares', 'Auriculares HyperX Cloud Stinger 2', 'HyperX', 'nuevo',
   'Auriculares para juegos con microfono abatible y almohadillas de espuma viscoelastica.',
   '{"Controladores": "50 mm", "Microfono": "Abatible con silencio automatico", "Conexion": "Jack 3.5 mm", "Peso": "275 gramos"}', 1290, null, 0),
  ('20000000-0000-0000-0000-000000000013', 'auriculares', 'Audifonos Redragon Zeus X', 'Redragon', 'nuevo',
   'Sonido envolvente 7.1 por USB con iluminacion RGB y diadema acolchada.',
   '{"Sonido": "Surround 7.1 virtual", "Controladores": "53 mm", "Conexion": "USB", "Iluminacion": "RGB"}', 1680, 1950, 3)
on conflict (id) do nothing;
