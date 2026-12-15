# ADR-006 — Robustez: peticiones inválidas, abuso (DoS) e integridad de punta a punta

**Fecha:** 2026-12-06
**Estado:** Aceptada
**Decide:** Michael Salgado Leiva
**Relacionada:** ADR-001, ADR-003, ADR-004, ADR-005, RN-10, RN-42, RN-43, RN-44, módulo 7

---

## Contexto

El módulo 7 pide responder cuatro preguntas sobre el sistema real, no en
abstracto:

1. ¿Cómo se distingue una petición válida de una inválida, y qué recibe cada una?
2. ¿Qué pasa si alguien manda muchísimas peticiones (denegación de servicio, DoS)?
3. ¿Cómo se asegura que una operación de negocio queda completa o no queda,
   de punta a punta, incluso entre dos sistemas?
4. ¿Qué scripts y operaciones tienen que ser idempotentes, y por qué?

Este ADR registra la estrategia que ya está construida, la evidencia (archivos y
pruebas) y lo que falta.

## Atributos de calidad

| Atributo | Qué se pide aquí |
|---|---|
| Integridad | Una factura existe completa (número, líneas, pagos, existencias, aviso) o no existe. |
| Seguridad | Ninguna regla depende del navegador: quien llama la API directo choca con la base. |
| Disponibilidad | Un pico de visitas o un abuso no tumba la tienda ni la factura. |
| Costo | Cero: planes gratuitos de Vercel y Supabase. |
| Facilidad de diagnóstico | Cada rechazo dice por qué, con el código HTTP correcto. |

## Alternativas consideradas

1. **Confiar en las validaciones del navegador.** Rápido de escribir, pero
   cualquiera puede llamar la API de Supabase con la llave pública sin pasar
   por la página. Descartada.
2. **Un backend propio que valide todo y limite peticiones por IP.** Control
   total, pero es el servidor que ADR-001 decidió no mantener: más costo, más
   superficie de ataque y otro punto de falla. Descartada.
3. **Defensa en capas con la base como autoridad.** El navegador valida para
   ayudar a Julio (mensajes claros), pero la decisión final la toma Postgres:
   restricciones, RLS, funciones en una sola transacción y disparadores. La
   plataforma (Vercel y Supabase) absorbe el volumen; la caché reduce el
   trabajo por visita. **Elegida.**
4. **Poner un WAF o limitador de peticiones pago delante de todo.** Útil con
   tráfico real alto; hoy es una tienda local con un solo administrador.
   Descartada por ahora (YAGNI), queda como el siguiente paso si la prueba de
   carga o el tráfico lo piden.

## Decisión

### 1. Peticiones válidas e inválidas

Una petición se revisa tres veces, y la última es la que manda:

| Capa | Qué revisa | Evidencia |
|---|---|---|
| Navegador (dominio puro) | Formato y reglas, para mostrar el error antes de enviar | `dominio/factura.js`, `dominio/producto.js`, `dominio/contacto.js`, con sus pruebas |
| Políticas RLS | Quién puede leer o escribir cada fila | `002_seguridad.sql`, `012_avisos.sql`; pruebas `002_acceso.sql` |
| Restricciones y funciones de Postgres | Que el dato tenga sentido: precio ≥ 0, existencias ≥ 0, total = subtotal − descuento, pagos que suman el total, números de factura sin repetir, WhatsApp de 8 dígitos, enlaces `https://` | `001_tablas.sql`, `003`, `009`, `011`; pruebas SQL |

Cada rechazo lleva el código HTTP que le corresponde, y el panel lo traduce a
un mensaje para Julio:

| Código | Cuándo |
|---|---|
| 400 | Una restricción de la base (dato inválido, `23514`) |
| 401 | Sin sesión, o sin el secreto en `/api/avisos` |
| 403 | Con sesión pero sin permiso (RLS, `42501`) |
| 404 | Ruta que no existe (página propia `404.html`) |
| 405 | Método equivocado en `/api/avisos` |
| 409 | Conflicto: la misma clave de factura con otros datos (RN-43), o borrar un producto ya vendido |
| 503 | La base no responde (`/api/health`, `/api/avisos`) |

### 2. Abuso y denegación de servicio

- **La plataforma absorbe el volumen.** Vercel sirve los archivos desde su
  red de distribución y trae mitigación de DDoS en todos los planes; los
  archivos con versión se guardan un año en caché (`vercel.json`).
- **La tienda casi no pega a la base.** El service worker sirve el sitio desde
  el teléfono (stale-while-revalidate) y el catálogo es una sola lectura.
- **Caché antes que escalar (aplico M7).** `/api/health` reusa su revisión
  10 segundos y, si llegan muchas visitas a la vez, todas esperan la misma
  consulta (`conCache` en `api/_salud.js`, probado con 50 visitas
  simultáneas → 1 consulta).
- **Todo tiene tiempo límite.** El healthcheck espera a la base 3 segundos;
  el consumidor de avisos, 60.
- **Lo que escribe está cerrado.** Escribir en la base exige la sesión del
  administrador (RLS); `/api/avisos` exige un secreto comparado en tiempo
  constante. Un atacante sin sesión solo puede leer lo que ya es público.
- **Inicio de sesión.** Supabase Auth limita los intentos de inicio de sesión
  por dirección IP.
- **Las fotos tienen límite.** El bucket solo acepta JPEG de hasta 1 MB
  (`006_fotos_productos.sql`).

### 3. Integridad de punta a punta

- **Una transacción por operación de negocio.** `emitir_factura` asigna el
  número, guarda líneas y pagos, descuenta existencias y anota el aviso de
  agotado, todo junto: si un paso falla, no queda nada (RN-10, pruebas
  `003_facturacion.sql` y `010_avisos.sql`).
- **Reintentos sin duplicar.** La clave de idempotencia de la factura (RN-43)
  hace que un reintento devuelva la factura existente; el borrador (RN-44) la
  conserva aunque la página se recargue.
- **Dos sistemas sin transacción común → compensación.** Si las fotos suben y
  la base rechaza el producto, se borran las fotos recién subidas; si se corta
  la red, se conservan, porque no se sabe si el producto se guardó.
- **Trabajo no crítico fuera de la transacción → cola.** El correo de agotado
  se anota en la misma transacción (outbox) y se envía después, con
  reintentos y cola de fallidos (ADR-005).
- **El comprobante no cambia.** Cada factura guarda los datos del emisor con
  que se emitió (RN-42).

```mermaid
flowchart LR
  Navegador["Navegador<br/>(dominio: ayuda a Julio)"] -- "HTTPS + sesión" --> API["Supabase API<br/>(PostgREST)"]
  API -- "RLS: ¿quién?" --> Base[("Postgres<br/>restricciones: ¿tiene sentido?")]
  Base -- "rechazo" --> Codigo["400 / 403 / 409<br/>con mensaje"]
  Base -- "emitir_factura:<br/>una transacción" --> Todo["número + líneas + pagos<br/>+ existencias + aviso"]
  Todo -- "outbox" --> Cola[("avisos")] --> Consumidor["/api/avisos<br/>reintentos + DLQ"]
  Visitante["Muchos visitantes"] -- "CDN + service worker" --> Vercel["Vercel"]
  Vercel -- "/api/health<br/>caché 10 s" --> API
```

### 4. Qué es idempotente y por qué

| Script u operación | Por qué tiene que serlo | Cómo |
|---|---|---|
| Migraciones 001 a 013 e `instalacion-completa.sql` | Quien clona el repo puede correrlas más de una vez | `if not exists`, `create or replace`, `drop … if exists`, semillas con `where not exists`; CI instala dos veces |
| Semilla del administrador | Correrla dos veces no debe dar dos perfiles | `on conflict do nothing` |
| `emitir_factura` | El internet se cae después de guardar | Clave de idempotencia y huella (RN-43) |
| Consumidor de avisos | Puede caerse a la mitad o correr dos veces | Reserva con `skip locked`, `Idempotency-Key` en el correo, anotar solo si sigue pendiente |
| Marcar un aviso revisado, guardar Datos del negocio | Doble clic | Solo cambia lo que sigue en el estado esperado; Datos del negocio envía solo lo que cambió |
| Exportar el esquema | Se corre cada vez que cambia la base | Solo lee |

Lo que **no** es idempotente a propósito: anular una factura (la segunda vez
se rechaza, para que Julio sepa que ya estaba anulada) y crear un producto
(el formulario avisa si ya hay uno igual y ofrece abrirlo, pero la decisión es de Julio).

### 5. Prueba de carga (14 de diciembre de 2026)

`npm run carga` (README, sección Docker) corre `pruebas-carga/tienda.js` con
k6 contra el ambiente de Docker en la computadora de Michael, nunca contra la
base de Julio: `scripts/carga.js` se niega si la base no es `localhost`.
Dos escenarios a la vez durante 2 minutos:

| Escenario | Carga | Meta | Resultado |
|---|---|---|---|
| Visitantes: abren la tienda, piden el catálogo y el contacto | De 0 a 50 usuarios simultáneos en 30 s, 1 min con 50, pico de 100 | 95 % de respuestas en menos de 500 ms | **4.39 ms** (p95); promedio 2.65 ms, máximo 40 ms |
| | | Menos de 1 % de errores | **0 %** (0 de 8,820 peticiones) |
| Intrusos sin sesión: crear productos, emitir facturas, gastar números de cotización | 10 usuarios todo el tiempo | 100 % rechazadas (401 o 403) | **100 %** (3,579 de 3,579) |

En total: 12,399 peticiones, unas 101 por segundo, con todos los chequeos en
verde.

**Lo que encontró la primera corrida:** el chequeo de la cotización falló las
1,200 veces. La base de Docker se había creado antes de la migración 015, así
que la función no existía y Supabase respondía "no existe" en vez de "no
autorizado". La prueba exige un rechazo de seguridad, no cualquier error, y
por eso lo detectó. Con `npm run docker:reiniciar-datos` la base quedó al día y
la segunda corrida pasó completa. Lección: después de una migración, reiniciar
los datos de Docker antes de probar.

**Qué mide y qué no:** mide la arquitectura (nginx sirviendo el sitio,
PostgREST, RLS y Postgres) en una sola computadora, sin la red de internet de
por medio. No mide la latencia real de Vercel y Supabase desde Honduras ni los
límites del plan gratis; esos los vigilan UptimeRobot y `/api/health` en
producción.

**Decisión sobre el limitador de peticiones:** no se agrega (YAGNI). Con 100
visitantes simultáneos, muchísimo más que el tráfico real de una tienda local,
el p95 quedó 100 veces por debajo de la meta, y lo que importa en seguridad
(rechazar escrituras sin sesión) se cumplió el 100 % bajo carga. Se vuelve a
evaluar si el monitoreo muestra tráfico anormal o si se abren cuentas a más
personas.

## Consecuencias

- Una regla nueva se escribe dos veces (dominio y base). Es el costo de no
  confiar en el navegador; las pruebas de las dos capas lo vigilan.
- No hay limitador de peticiones propio: si alguien abusa de la lectura
  pública del catálogo, lo frena el límite del plan de Supabase y no una regla
  nuestra. La prueba de carga (sección 5) mostró que hoy no hace falta.
- Los textos no tienen largo máximo en la base (nombre de producto, cliente).
  Con un solo administrador el riesgo es bajo; si se abren cuentas a más
  personas, se agrega una restricción de largo.
- La caché del healthcheck puede mostrar hasta 10 segundos de atraso: un
  monitor que consulta cada minuto no lo nota.
