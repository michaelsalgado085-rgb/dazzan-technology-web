# Bitácora de uso de IA

Registro de dónde se usó inteligencia artificial en este proyecto y, sobre
todo, dónde el criterio del ingeniero corrigió o rechazó lo que la herramienta
propuso. Principio 12 de `PRINCIPIOS.md`: la IA propone, el ingeniero dispone.

Este archivo alimenta el entregable 16 del proyecto final (bitácora de IA con
commits verificados), que exige señalar dos commits reales con su SHA. Las
reglas que sigue la herramienta están en `CLAUDE.md`.

---

## Herramienta usada

**Claude, de Anthropic**, desde la aplicación de Claude con un proyecto que
guarda las instrucciones del repositorio. Modelos: Opus 5 hasta el 11 de
noviembre de 2026, Fable 5.2 desde el 12 y Opus 5.5 al cierre del proyecto
(diciembre).

**Cómo cambió el flujo.** Al principio la herramienta solo leía y escribía
archivos en la carpeta, y el ingeniero corría todo en su terminal. Desde
diciembre trabaja en un espacio propio en la nube: clona el repositorio, corre
`npm test`, `npm run lint`, las pruebas SQL en un Postgres local y revisa las
pantallas en un navegador automatizado (Playwright) antes de entregar. Entrega
los commits en un archivo *bundle* de Git dentro de la carpeta del proyecto.
El ingeniero los trae a su rama, corre las pruebas otra vez, hace el `push`,
abre el Pull Request, lee el diff, escribe la autorrevisión y hace el merge con
su nombre. La herramienta no tiene permiso de escribir en GitHub ni acceso a
las llaves secretas.

**Para qué se usó:** andamiaje de módulos, redacción de documentación,
escritura de código y de casos de prueba, y revisión cruzada de consistencia
entre los documentos del repositorio.

**Para qué NO se usó:** para definir reglas de negocio. Esas salen del cliente:
el plazo de la garantía, que los precios ya incluyen el ISV, cómo se numeran
las facturas, qué datos del comprador se anotan y cómo se imprime. Las veces
que una regla se escribió sin verificarla antes con él, hubo que corregirla
(R-05 y R-08). Ningún commit entra a `main` sin pasar por Pull Request con
revisión.

**Sobre las pruebas:** hasta el 11 de noviembre la herramienta escribió tanto
el código como sus pruebas. Eso es una especificación circular: las pruebas
describen lo que el código hace, no necesariamente lo que el negocio pidió.
Desde el 12 de noviembre rige R-09.

**Convención de autoría:** hasta diciembre, los commits escritos por la
herramienta llevaban el trailer `Co-Authored-By`. Desde R-13 la autoría se
declara en cada Pull Request, con una línea que dice qué escribió la IA, y en
esta bitácora. Los commits no llevan pie automático.

---

## Registro de decisiones

### R-01 — Repartir los commits en varios días

**Qué propuso la IA:** commitear de una vez todo el trabajo terminado.

**Qué decidió el ingeniero:** retener archivos ya listos en disco para
commitearlos en días distintos.

**Razón:** el entregable 2 exige 25 commits en al menos 5 días distintos y
advierte que un repositorio armado en una sola noche no pasa. Concentrar la
historia contradice el principio 7, integrar seguido y en pasos pequeños: 25
commits en una madrugada no son integración continua, son una entrega disfrazada
de proceso.

**Estado:** decisión de proceso, sin commit asociado.

---

### R-02 — Partir `base.css` en tres archivos

**Qué propuso la IA:** dejar el archivo de 594 líneas como estaba y posponer la
división, para no mezclar un refactor con la entrega en curso.

**Qué decidió el ingeniero:** hacer la división igual.

**Razón:** `ESTANDARES.md` fija un máximo de ~200 líneas por archivo con una
sola responsabilidad. `base.css` mezclaba tokens de marca, reset, encabezado,
portada, controles, tarjetas, panel de cotización y pie: son ocho razones
distintas para cambiar el mismo archivo. Es una clase dios en CSS. Aceptar la
recomendación habría dejado el único archivo del proyecto que viola SRP, y la
conveniencia de no interrumpir una entrega no es razón suficiente para
contradecir un estándar propio.

**Estado:** pendiente de ejecutar. Registrado como DT-P1 en `PENDIENTES.md`.
Al 14 de diciembre `base.css` creció a 926 líneas: la deuda empeoró y se
declara así en la defensa, no se esconde.

---

### R-03 — Rechazar el catálogo de productos inventado

**Qué propuso la IA:** trece productos con marca, precio, existencias y ficha
técnica, generados por el modelo para poder ver la página armada.

**Qué decidió el ingeniero:** rechazarlos y reemplazarlos por el inventario
real del local.

**Razón:** el entregable 1 declara un cliente real y el 13 pide una fotografía
de ese cliente usando el producto; el profesor puede contactarlo. Un catálogo
con equipos que Julio no tiene convierte el producto en una maqueta y rompe los
dos entregables a la vez. Además, los precios inventados por un modelo no
reflejan el mercado de equipo usado en San Pedro Sula, así que ni siquiera
sirven como dato de prueba realista.

**Estado:** ejecutado. Desde el 22 de noviembre Julio carga su inventario real
desde el panel (RF-23) y la tienda lo lee de Supabase. Los 13 productos de
ejemplo quedaron solo en la base de prueba de Docker, donde no los ve ningún
cliente.

---

### R-04 — Rechazar una atribución inexacta en la descripción del Pull Request

**Qué propuso la IA:** cerrar la descripción del PR con el pie automático
`Generated with Claude Code`, más un enlace a la sesión.

**Qué decidió el ingeniero:** rechazarlo y pedir una redacción que dijera la
verdad.

**Razón:** Claude Code es un producto distinto, de terminal, que no se usó en
este proyecto; la asistencia vino de la app de Claude con acceso a la carpeta
del repositorio. Declarar una herramienta que no se usó es el mismo error que
ocultar la que sí se usó, solo que en la otra dirección, y el entregable 12
pregunta explícitamente qué herramienta se utilizó. Se reemplazó por una línea
que nombra el modelo real y remite a este archivo.

**Cómo se detectó:** el bloque venía listo para copiar y pegar. Se leyó antes
de pegarlo.

**Estado:** aplicado en la descripción del PR de la rama
`feat/catalogo-y-documentacion`.

---

### R-05 — El ISV: dos correcciones a lo que la IA dio por hecho

**Qué propuso la IA:** en la primera versión de `calcularTotales()` sumó 15% de
ISV a todas las líneas de la cotización, sin que nadie se lo hubiera indicado.

**Primera corrección (8 de noviembre):** el cliente aclaró que el equipo usado
no paga ISV. Se corrigió para gravar solo el producto nuevo.

**Segunda corrección (12 de noviembre):** al recibir la factura real del
negocio se vio que no tiene línea de ISV, y el cliente confirmó que los precios
ya lo llevan incluido. El cálculo se elimina por completo (RN-08).

**Razón:** las 81 pruebas de ese momento pasaban en verde con la regla
equivocada. Que una suite pase no significa que el código sea correcto: solo
que cumple el contrato que está escrito, y ese contrato lo había escrito la
misma herramienta. El error no lo encontró ninguna prueba; lo encontró el
cliente.

**Estado:** primera corrección aplicada en el commit `1d85d01`. La segunda está
pendiente de ejecutar.

---

### R-06 — Dónde vive el cálculo de totales

**Qué propuso la IA:** dos opciones. Mover `calcularTotales()` a
`cotizacion.js`, o dejarla en `utils.js` importando ahí la condición del
producto. Recomendó la primera.

**Qué decidió el ingeniero:** moverla a `cotizacion.js`.

**Razón:** SRP se mide en razones para cambiar. En `utils.js` la función
convivía con el formato de moneda y el escapado de HTML; decidir qué entra en
un total es regla de negocio y pertenece al módulo de ventas.

**Nota:** aquí no hubo rechazo, hubo elección entre alternativas. Se registra
porque la decisión la tomó el ingeniero, pero no cuenta como corrección.

**Estado:** aplicado en el commit `1d85d01`.

---

### R-07 — El número de la próxima factura

**Qué propuso la IA:** preguntarle al cliente por qué número de factura va,
para que el sistema arrancara desde ahí.

**Qué decidió el ingeniero:** no preguntarlo. Que sea un dato que el cliente
configura el día que empiece a usar el sistema.

**Razón:** el negocio sigue vendiendo mientras el sistema se construye.
Cualquier número obtenido hoy estaría vencido el día del arranque y habría
quedado escrito fijo en algún lado. Es el principio de no soldar valores en el
código aplicado a un dato que cambia todos los días. Quedó como DT-10.

**Estado:** decisión de diseño registrada; se implementa con el panel.

---

### R-08 — No enviar el entregable 4 sin ver el documento del cliente

**Qué propuso la IA:** terminados los ADR y el documento de arquitectura,
indicó llenar el formulario del entregable 4 y verificarlo de inmediato.

**Qué decidió el ingeniero:** esperar a que el cliente enviara su factura y sus
condiciones de garantía, por si cambiaban algo de lo escrito.

**Razón:** cambiaban. La IA había documentado en DT-08, RN-09, el ADR-002 y el
diagrama de contexto que el sistema emitía solo una garantía y que la factura
la sacaba el datáfono. Lo había escrito a partir de una descripción de segunda
mano. El documento real mostró una factura numerada y el cliente aclaró que el
datáfono no tiene relación con ella. De haberse enviado, el entregable habría
quedado verificado con una arquitectura que describía mal el negocio.

**Estado:** documentos corregidos el 12 de noviembre, antes del envío.

---

### R-09 — Las reglas de negocio se confirman antes de escribir las pruebas

**Qué venía haciendo la IA:** escribir el código y sus pruebas en la misma
sesión, derivando las pruebas de su propio código.

**Qué decidió el ingeniero:** la IA puede seguir escribiendo las pruebas, pero
toda regla de negocio se le presenta antes y él la confirma o la corrige. Si
la IA escribe código y pruebas juntos, lo avisa al inicio y entrega al final
qué revisó, qué no pudo verificar y qué necesita confirmación.

**Razón:** R-05. Una suite escrita por la misma herramienta que escribió el
código no es evidencia de que el negocio quedó cubierto.

**Estado:** vigente desde el 12 de noviembre de 2026.

---

### R-10 — El buscador va primero, no las ofertas

**Qué propuso la IA:** abrir la tienda con la franja de ofertas arriba y el
buscador debajo.

**Qué decidió el ingeniero:** el buscador siempre primero; las ofertas debajo,
en una franja con el degradado de la marca, y escondidas mientras el cliente
filtra (RN-48).

**Razón:** el cliente que entra a la tienda casi siempre busca algo concreto
("RAM", "Dell"). Poner la publicidad antes de lo que vino a hacer es diseñar
para el negocio y no para el usuario. Principio 1: se escribe para humanos, y
eso incluye la pantalla.

**Estado:** aplicado en el commit `5da080d`.

---

### R-11 — La factura de prueba no decía "PRUEBA"

**Qué afirmó la IA:** que en el ambiente de Docker las facturas iban a salir
marcadas como de prueba, porque la semilla cambiaba el nombre del negocio.

**Qué hizo el ingeniero:** no se quedó con la afirmación. Emitió una factura
real en Docker (a "Doña Olga") y vio que no decía PRUEBA.

**Causa:** la factura imprime la **razón social**, y la semilla solo cambiaba
el nombre comercial. La IA dio por hecho un comportamiento sin comprobarlo en la
pantalla.

**Razón:** principio 12, la IA propone y el ingeniero verifica; y principio 6:
la evidencia es lo que se ve funcionando, no lo que el asistente dice que hizo.
Una factura de prueba que parece real es justo el riesgo que la marca evitaba.

**Estado:** corregido en el commit `996ad81`.

---

### R-12 — Quitar el ejemplo "CPU: Intel" del campo de especificaciones

**Qué propuso la IA:** dejar un texto de ejemplo dentro del campo de
especificaciones ("CPU: Intel…") como guía para llenarlo.

**Qué decidió el ingeniero:** quitarlo. La plantilla que aparece al elegir
"Laptops" ya trae los nombres en orden, y el ejemplo solo estorbaba.

**Razón:** principio 5 (KISS): una ayuda que repite lo que la pantalla ya
muestra no ayuda. Julio llena ese campo desde el celular, donde cada línea de
más cuesta.

**Estado:** aplicado en el commit `ecb00fe`.

---

### R-13 — Sin pie automático de atribución en commits y PRs

**Qué hizo la IA:** agregar un pie de atribución automático al final de los
mensajes de commit, después de que el ingeniero había pedido que no lo hiciera.

**Qué decidió el ingeniero:** rehacer esos commits sin el pie y declarar la
autoría en un solo lugar verificable: la línea "Aviso: el código … lo escribí
yo (Claude)" en cada Pull Request, más esta bitácora.

**Razón:** principio 12: una instrucción explícita del ingeniero no se
reemplaza por la costumbre de la herramienta. Y R-04 ya había mostrado que un
pie automático puede declarar algo inexacto.

**Estado:** vigente. Los commits se rehicieron antes del push, por eso no hay
SHA con el pie.

---

### R-14 — Cuenta demo: solo lectura, con pruebas escritas por el ingeniero

**Qué propuso la IA:** dos opciones para la cuenta del profesor (entregable
15): un administrador normal, sin trabajo extra, o un rol `demo` de solo
lectura.

**Qué decidió el ingeniero:** solo lectura, y escribir él mismo las pruebas
del contrato antes de pedir la implementación (módulo 9).

**Razón:** un administrador normal habría dejado ver facturas con nombres y RTN
de clientes reales y cambiar el inventario de Julio. Lo que no se delega es
definir qué es correcto: por eso las pruebas son del ingeniero y la IA solo
implementa hasta que pasen.

**Cómo quedó el historial:** las reglas y las pruebas entraron primero, en el
commit `0e75c4a`, y fallaban porque el rol `demo` no existía. La IA redactó el
SQL de esas pruebas a partir de las reglas que definió el ingeniero, y se
declara así en el encabezado del archivo. Después vino la implementación
(migración 016 y panel) sin cambiar ninguna afirmación.

**Lo que la IA tuvo que pedir:** la prueba 5 seguía en rojo con la
implementación lista. La causa era que la prueba `013` vuelve a correr la
migración 015, que deja `tomar_numero_cotizacion()` sin la rama de la demo. La
IA propuso agregar al inicio del archivo del ingeniero una línea que vuelve a
correr la 016, como ya hacen las pruebas 012 y 013. No cambia ninguna
afirmación; va en un commit aparte para que el ingeniero la apruebe o la
rechace en el PR (`CLAUDE.md`: las pruebas no se tocan sin permiso).

**Estado:** en `main` (PR #66).

---

### R-15 — Producto escrito a mano en la factura: pruebas primero

**Qué pidió el cliente:** poder escribir en la factura un producto que no
está en el inventario, con todos sus datos, sin tener que darlo de alta.

**Qué hizo la IA:** antes de escribir código avisó que la base exigía que
toda línea viniera del inventario (`producto_id` obligatorio, existencias y
precio de la base) y presentó ocho reglas. El ingeniero las confirmó (RN-56).

**Cómo quedó el historial:** las pruebas entraron primero, en `43b9aeb`, con 11
en rojo. Cada commit de la implementación fue bajando los rojos (11, 5, 2, 1)
hasta quedar todo en verde, sin tocar ninguna afirmación nueva.

**Una prueba existente sí cambió:** la de `convertirEnFactura` decía que lo
escrito a mano en una cotización "queda fuera". La regla 7 de RN-56 lo cambió a
propósito, así que la prueba se actualizó en el mismo commit de las pruebas,
con un comentario que lo explica. No es aflojar una prueba: es la regla nueva,
confirmada antes.

**Lo que encontró el ingeniero después:** al probarlo vio que las
especificaciones a mano eran texto libre, y que una laptop escrita a mano
podía salir en la factura en otro orden que la misma laptop del inventario. La
IA no lo había previsto. Se agregó RN-57: la línea a mano usa la plantilla de
RN-46 y la misma función que ordena las especificaciones del inventario, con
sus pruebas primero (`755cff4`).

**Estado:** RN-56 en `main` (PR #69); RN-57 en la rama `feat/plantilla-factura-a-mano`.

---

## Commits a declarar en el entregable 16

Se necesitan dos SHAs verificables.

| Decisión | SHA | Estado |
|---|---|---|
| R-05 — el ISV que la IA sumó a todo, corregido con la regla del cliente | `1d85d01` | en `main` |
| R-10 — el buscador primero, las ofertas debajo | `5da080d` | en `main` |
| R-11 — la factura de prueba no decía PRUEBA | `996ad81` | en `main` |
| R-12 — quitar el ejemplo de especificaciones | `ecb00fe` | en `main` |
| R-14 — pruebas de la cuenta demo antes de la implementación | `0e75c4a` | en `main` |
| R-15 — pruebas del producto a mano antes de la implementación | `43b9aeb` | en `main` |
| R-15 — el ingeniero detectó el orden de las especificaciones a mano (RN-57) | `755cff4` | en `feat/plantilla-factura-a-mano` |
| R-02 — partir `base.css` | pendiente | sin ejecutar |
