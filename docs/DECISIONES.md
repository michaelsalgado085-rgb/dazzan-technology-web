# Decisiones técnicas

Registro de decisiones de arquitectura y sus motivos.

## DT-01 — JavaScript modular sin framework

**Fecha:** 2026-11-07
**Decisión:** Usar módulos ES6 nativos en lugar de React, Vue o similar.
**Motivo:** El alcance es un catálogo con filtros y lista de cotización. Un
framework agregaría build, dependencias y complejidad sin beneficio
proporcional (YAGNI).
**Consecuencia:** El sitio se sirve con Live Server sin paso de compilación.

## DT-02 — Separación en archivos por responsabilidad

**Fecha:** 2026-11-07
**Decisión:** Dividir el HTML único anterior en `index.html`, hojas de estilo
por capa y módulos JS por dominio.
**Motivo:** SRP y mantenibilidad. Un archivo monolítico impide revisar cambios
en Pull Requests y genera conflictos de merge.
**Consecuencia:** Más archivos, pero diffs legibles y responsabilidades claras.

## DT-03 — Dependencias solo de desarrollo

**Fecha:** 2026-11-07
**Decisión:** Incorporar Node.js, Vitest y ESLint como dependencias de
desarrollo, manteniendo cero dependencias en ejecución.
**Motivo:** El proyecto exige suite de pruebas e integración continua. Probar
lógica pura requiere un ejecutor; el sitio publicado no necesita ninguno.
**Consecuencia:** `node_modules` existe en desarrollo pero nunca se despliega.
El sitio sigue siendo archivos estáticos.

## DT-04 — Lógica pura separada del DOM

**Fecha:** 2026-11-07
**Decisión:** Los módulos `utils`, `producto`, `catalogo` y `cotizacion` no
tocan el DOM: reciben datos y devuelven datos. El renderizado vive aparte.
**Motivo:** Permite probar las reglas de negocio sin simular un navegador, y
cumple el principio de inversión de dependencias.
**Consecuencia:** Cobertura alta con pruebas rápidas, sin jsdom.

## DT-05 — Catálogo alimentado por un único JSON

**Fecha:** 2026-11-07
**Decisión:** `data/productos.json` es la fuente única del catálogo.
**Motivo:** El dueño debe poder cambiar precios y stock sin tocar código, y sin
servidor es la opción más simple: editar el archivo desde GitHub.
**Consecuencia:** Las actualizaciones de stock dependen de una edición manual.
Si la frecuencia resulta inmanejable, se evaluará un backend (Fase 3).

## DT-06 — Stock por modelo, no por unidad

**Fecha:** 2026-11-07
**Decisión:** El campo `stock` cuenta unidades disponibles de un modelo.
**Motivo:** El negocio publica la fotografía del modelo, no de cada unidad
usada, y puede tener varias unidades del mismo modelo. Un inventario por unidad
no reflejaría cómo opera.
**Consecuencia:** El sitio advierte que la foto es referencial (RF-08).

## DT-07 — Vercel para alojar y Supabase para los datos

**Fecha:** 2026-11-09
**Decisión:** Publicar el sitio en Vercel y resolver persistencia,
autenticación y control de acceso con Supabase, consumido por su API REST con
`fetch` nativo. Ambos en plan gratuito.
**Motivo:** El cliente pidió emitir desde el sistema la factura de cada venta
con su garantía, lo que exige sesión y persistencia. Los entregables 3, 5, 8 y 11
exigen además login real, portal privado, healthcheck de API y base de datos
con políticas de acceso. Un sitio estático no cumple nada de eso. Razonado en
detalle en `adr/ADR-001-backend-gestionado.md`.
**Consecuencia:** Deja sin efecto la Fase 3 condicional de DT-05: el backend ya
no es hipotético. Se conserva DT-01 porque no se agrega ninguna dependencia en
ejecución. La llave pública de Supabase viaja al cliente y lo que protege los
datos son las políticas RLS, no el navegador.

## DT-08 — El documento que emite el sistema es la factura del negocio

**Fecha:** 2026-11-12 (reemplaza la versión del 2026-11-09)
**Decisión:** El sistema emite la **factura** que el negocio ya usa, con su
correlativo, y las condiciones de garantía para el reverso. En el código, en
la interfaz y en la documentación se llama "factura", que es la palabra del
cliente.
**Motivo:** La versión anterior de esta decisión decía que el sistema emitía
solo un certificado de garantía y que la factura la sacaba el datáfono. Se
escribió a partir de una descripción de segunda mano. Al recibir el documento
real se vio que el cliente entrega una factura numerada y que el datáfono no
tiene relación con ella (RN-09). La regla de diseño RC-04 pide que la pantalla
use el vocabulario del cliente, y su palabra es "factura".
**Consecuencia:** El sistema reproduce el formato actual del negocio y no
inventa datos fiscales: los campos de CAI, rango autorizado y fecha límite se
imprimen vacíos, como en su plantilla, salvo que el cliente los configure. El
sistema no gestiona la autorización fiscal ante el SAR; se declara en
"Limitaciones conocidas" y se recomendó al cliente consultarlo con su
contador. Lección registrada: no se documenta como hecho lo que todavía no se
verificó contra el documento del cliente.

## DT-09 — Los productos vendidos se marcan, no se borran

**Fecha:** 2026-11-09
**Decisión:** La fila del producto no se elimina al vender. Al emitir la
factura se descuentan las existencias, y un producto sin existencias deja de
aparecer en el catálogo y en el buscador.
**Motivo:** La garantía dura 3 meses y el comprador puede volver a reclamarla.
Si la fila se borra, la factura apunta a un registro inexistente y no se puede
consultar ni reimprimir. Razonado en
`adr/ADR-002-productos-vendidos.md`.
**Consecuencia:** Toda consulta de catálogo filtra por existencias. El filtro vive
en una sola función de `catalogo.js`, con su prueba, para que no se olvide en
alguna consulta suelta.

## DT-10 — El correlativo de factura se configura al arrancar y no se reutiliza

**Fecha:** 2026-11-12
**Decisión:** El número de la próxima factura es un dato de configuración que
el cliente escribe una sola vez, el día que empieza a usar el sistema. Desde
ahí el sistema lo incrementa de uno en uno. Una factura anulada conserva su
número: la siguiente lleva el número que sigue.
**Motivo:** El negocio ya va por un correlativo propio y sigue vendiendo
mientras el sistema se construye, así que cualquier número fijado hoy estaría
vencido el día del arranque. Lo de las anuladas lo confirmó el cliente (RN-10).
**Consecuencia:** El incremento ocurre en la base de datos, no en el
navegador, para que dos ventas simultáneas no puedan recibir el mismo número.
Anular es un cambio de estado, no un borrado.

## DT-11 — Factura y garantía se imprimen como dos trabajos separados

**Fecha:** 2026-11-12
**Decisión:** La pantalla de la factura tiene dos acciones: "Imprimir factura"
e "Imprimir garantía".
**Motivo:** La impresora del local imprime una cara por vez. El cliente
prefiere voltear la hoja antes que gastar dos (RN-15). Con un solo trabajo de
dos páginas saldrían dos hojas.
**Consecuencia:** El plazo y la fecha de la garantía van en el frente, en la
factura, para que el reverso sea idéntico en todas las ventas. Eso deja
abierta la opción de imprimir varios reversos por adelantado sin tocar código.

## DT-12 — Sin tabla de clientes

**Fecha:** 2026-11-17
**Decisión:** El nombre del cliente y su RTN o identidad se guardan dentro de
cada factura. No hay tabla `clientes`.
**Motivo:** El cliente no pidió historial de compradores y no se registra
teléfono (RN-11). Una tabla aparte sería construir algo que nadie usa (YAGNI).
**Consecuencia:** Si un comprador vuelve, su nombre se escribe de nuevo. Buscar
las compras de una persona sigue siendo posible, filtrando las facturas por
nombre. Si el negocio llega a pedir historial de clientes, se agrega la tabla
y se llena a partir de las facturas existentes.

## DT-13 — La factura se emite en una sola operación dentro de la base

**Revisada:** 2026-11-19 por ADR-003. Las reglas pasan a vivir en
`dominio/factura.js`; la base conserva la transacción y sus restricciones solo
como respaldo ante concurrencia y acceso directo a la API.

**Fecha:** 2026-11-17
**Decisión:** La función `emitir_factura` toma el siguiente número, guarda la
factura y sus líneas, descuenta las existencias y calcula el total, todo en
una transacción. Si algo falla, no se guarda nada. Las tablas de facturas no
aceptan inserciones directas, ni siquiera del administrador.
**Motivo:** Con dos personas facturando a la vez no pueden salir dos facturas
con el mismo número (RN-10) ni venderse dos veces la última unidad (RF-27).
El precio se lee de la base, nunca del navegador, porque cualquiera puede
modificar lo que el navegador envía.
**Consecuencia:** El total se calcula en dos lugares: en JavaScript, para
mostrarlo mientras se llena la factura, y en la base de datos, que es el que
vale. Es una duplicación a propósito. Las reglas de la base tienen sus propias
pruebas en `supabase/pruebas/`, que CI corre contra un Postgres real.

## DT-14 — Los pagos van en su propia tabla

**Fecha:** 2026-11-19
**Decisión:** La factura ya no guarda un método de pago. Los pagos van en
`factura_pagos`, una fila por método con su monto, y `emitir_factura`
rechaza la factura si no suman exactamente el total.
**Motivo:** El cliente aclaró que un comprador puede pagar una parte en
efectivo y otra con tarjeta, y que hay que anotar cuánto con cada uno
(RN-20). Una columna por método dejaría campos vacíos y no impediría que la
suma no cuadre.
**Consecuencia:** El cambio se hizo en las migraciones 001 a 003 en vez de
agregar una 005, porque todavía no se habían aplicado en Supabase. Desde que
se apliquen, todo cambio al esquema es una migración nueva.

## DT-15 — La clave publicable de Supabase va en el código

**Fecha:** 2026-11-22
**Decisión:** La URL del proyecto y la clave publicable
(`sb_publishable_...`) viven en `CONFIG.SUPABASE`, versionadas.
**Motivo:** El navegador necesita esa clave para llamar la API, así que
cualquiera que abra el sitio la puede ver; esconderla del repositorio no la
protege. Lo que protege los datos es RLS: con esa clave, sin sesión, solo se
leen categorías y productos con existencias. La clave secreta nunca entra al
repositorio ni al navegador.
**Consecuencia:** La CSP permite conectarse a ese dominio (`connect-src`). Si
la clave se rota, se cambia en `config.js`.

## DT-16 — Sesión del panel: token en el navegador y marca en una cookie

**Fecha:** 2026-11-22
**Decisión:** El login llama a Supabase Auth desde el navegador. El token de
la sesión queda en `localStorage`, y aparte se pone la cookie
`dazzan_sesion=1`, que no lleva el token. `vercel.json` redirige `/admin` a
`/login` cuando esa cookie no está. La sesión se renueva sola y dura hasta
que el usuario la cierre.
**Motivo:** El sitio es estático y no tiene servidor propio que pueda guardar
el token en una cookie `HttpOnly`. La cookie de marca permite que el CDN no
sirva el panel a quien no entró, sin código en el servidor. Julio usa el panel
a diario en su teléfono (RNF-14): pedirle la contraseña cada hora sería un
estorbo.
**Consecuencia:** Si un atacante lograra ejecutar JavaScript en el sitio (XSS)
podría leer el token. Mitigaciones: la CSP no permite scripts en línea ni de
otros dominios, todo texto del usuario se escapa o se pinta con
`textContent`, y RLS limita lo que el token puede hacer. La cookie de marca se
puede falsificar, pero solo deja ver la pantalla vacía del panel: los datos
siguen exigiendo un token válido de administrador.

## DT-17 — La factura es otra página privada: `/admin/facturar`

**Fecha:** 2026-11-25
**Decisión:** La factura vive en `admin/facturar.html`, servida como
`/admin/facturar`, y no como una sección más de `admin.html`. Las dos páginas
comparten el arranque con sesión (`arranque-panel.js`). Desde el inventario se
abre con "Nueva factura" o, desde un producto, con `?producto=id`.
**Motivo:** SRP: el inventario y la factura son pantallas con su propio estado;
juntas, `admin.html` y su pantalla pasaban del límite de tamaño. Al quedar bajo
`/admin/`, la redirección de `vercel.json` (DT-16) ya la protege sin regla
nueva.
**Consecuencia:** El total que se ve se calcula en el navegador para mostrar,
pero la base cobra sus propios precios y rechaza la factura si los pagos no
cuadran con su total (migración 003): un precio cambiado en otro teléfono
mientras se factura no se cuela.

## DT-18 — La factura impresa sigue la plantilla del negocio

**Fecha:** 2026-11-28
**Decisión:** El frente de la factura copia la estructura de la plantilla que
el negocio usaba antes del sistema: encabezado con logo, lema y número
("INVOICE #"), datos del cliente, detalle con espacio libre en medio, método
de pago con casillas, totales, garantía y condiciones, datos fiscales para
completar y la franja de agradecimiento. Cada línea guarda una copia de las
especificaciones del producto (migración 007) para la columna "Descripción".
La página se imprime con margen cero para que el navegador no agregue su
encabezado y pie (dirección de la página, fecha y número de página).
**Motivo:** El cliente ya entrega esa factura y la reconoce. La copia de las
especificaciones sigue la misma regla que el precio: la factura reimpresa dice
lo que se vendió, aunque después se corrija la ficha del producto.
**Consecuencia:** La plantilla original era A4; se mantiene papel carta porque
RN-15 lo confirmó el cliente. Las facturas emitidas antes de la migración 007
no tienen especificaciones y muestran el nombre del producto. El ejemplo de la
plantilla no se sube al repositorio: tiene el nombre de un cliente real.

**Actualización 2026-11-29:** a pedido del cliente se quitaron los datos
fiscales, se agregaron los datos del emisor (razón social y RTN) junto a los
del cliente y el pie lleva el correo del negocio en vez del Instagram
(RN-16, migración 008). El correo va en la migración 008 con el visto bueno
de Michael: aunque es el mismo con el que se entra al panel, entrar pide
contraseña. También se quitó el descuento sobre el total (RN-13).
