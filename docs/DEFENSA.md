# Guía para la defensa

Cada pregunta anotada en clase, tal como quedó escrita, con la respuesta corta
y dónde está la prueba en el repositorio. Las respuestas largas viven en los
ADR; esta página es para estudiar.

---

## Preguntas para el profesor

> "El enunciado dice 'dominio propio o Vercel/Netlify/GitHub Pages'. Para la
> calificación, ¿un subdominio de Vercel pasa igual, o usted exige dominio
> propio comprado?"

Estado mientras tanto: el sitio está en `https://dazzan-technology-web.vercel.app`
y la plataforma del curso aprobó el entregable 8 con 100/100. Si el profesor
exige dominio propio, se compra y se conecta en Vercel sin cambiar el código.

---

## ¿Mi proyecto es un monolito?

Sí: un **monolito modular**. Un solo repositorio y un solo despliegue en
Vercel, separado por dentro en módulos (tienda, inventario, facturación,
datos del negocio, avisos) y en capas que no se mezclan. Lo que no vive en el
monolito es la base de datos, la autenticación y el almacenamiento de fotos:
son un servicio gestionado, Supabase (ADR-001).

¿Por qué no microservicios? Un solo comerciante, un solo administrador y cero
presupuesto: varios servicios desplegados por separado serían más costo y más
puntos de falla sin ningún beneficio hoy (KISS, YAGNI). El monolito modular
permite separar un módulo después si algún día hace falta.

**Evidencia:** `docs/arquitectura.md` (diagramas C4), carpetas
`assets/js/dominio`, `casos-de-uso` y `adaptadores`.

## ¿Bajo qué arquitectura lo hice?

**Arquitectura hexagonal (puertos y adaptadores)**, ADR-003:

- **Dominio** (`assets/js/dominio/`): las reglas de negocio puras. No conoce
  el navegador, la red, Supabase ni WhatsApp. Por eso se prueba sin nada de eso.
- **Casos de uso** (`assets/js/casos-de-uso/`): orquestan el dominio y
  declaran los puertos que necesitan (por ejemplo, un repositorio de facturas).
- **Adaptadores** (`assets/js/adaptadores/`): los de entrada son las pantallas;
  los de salida hablan con Supabase, Resend, IndexedDB o WhatsApp.
- Las dependencias apuntan hacia adentro (principio de inversión de
  dependencias, DIP).

**Evidencia:** `tests/arquitectura.test.js` hace fallar el CI si un archivo del
dominio importa algo de afuera o menciona el navegador, la red o WhatsApp.

## ¿Cómo se hicieron las conexiones a los sitios externos, como Supabase?

Cada servicio externo tiene su **adaptador de salida**; ninguna regla de
negocio lo conoce directamente.

| Servicio | Cómo se conecta | Dónde |
|---|---|---|
| Supabase (base de datos) | API REST (PostgREST) con la **llave pública** y, en el panel, el token de la sesión. Las políticas RLS deciden qué puede hacer cada quien | `adaptadores/salida/*-supabase.js` |
| Supabase Auth | Inicio de sesión con correo y contraseña; el token se renueva solo | `adaptadores/salida/autenticacion-supabase.js` |
| Supabase Storage | Las fotos se suben con el token del administrador; la tienda las lee públicas | `adaptadores/salida/fotos-supabase.js` |
| Resend (correo) | **Solo desde el servidor** (`api/avisos.js` en Vercel); la llave vive en las variables de entorno, nunca en el código | `api/_avisos.js` |
| WhatsApp | Enlaces `wa.me` con el mensaje armado; el número sale de Datos del negocio | `adaptadores/salida/whatsapp.js` |

La llave pública puede estar en el código a propósito: sola no da acceso a
nada que RLS no permita. Las llaves secretas (`sb_secret_…`, Resend) solo están
en Vercel (aplico M7: llaves de APIs externas solo en el servidor).

## Herramientas que provoquen estrés a la plataforma

**k6**, con `npm run carga`, contra la copia de la base en Docker, nunca contra
la de Julio (el script se niega si la base no es `localhost`). Durante 2
minutos hay dos escenarios a la vez:

- hasta **100 visitantes simultáneos** que abren la tienda y piden el catálogo;
- **10 intrusos** sin sesión que intentan crear productos, emitir facturas y
  gastar números de cotización.

Resultado del 14 de diciembre: el 95 % de las respuestas tardó **4.39 ms** (la
meta era menos de 500), **0 %** de errores en 8,820 peticiones de visitantes y
**100 %** de los intentos de los intrusos rechazados. La primera corrida falló
porque la base de Docker no tenía la migración 015: la prueba distinguía "no
autorizado" de "no existe". Detalle en ADR-006, sección 5.

## ¿Qué pasaría si me hace un ataque de denegación de servicios?

Defensa en capas (ADR-006, sección 2): Vercel sirve el sitio desde su red con
mitigación de DDoS incluida; el service worker hace que la tienda casi no
consulte la base; todo tiene tiempo límite; `/api/health` reusa su revisión
10 segundos; escribir exige sesión o secreto. No hay limitador de peticiones
propio: la prueba de carga con 100 visitantes dio 4.39 ms en el p95 y rechazó
el 100 % de las escrituras sin sesión, así que hoy no hace falta (YAGNI).

## ¿Cómo administra mi proyecto una petición válida o no válida?

Tres revisiones y la última manda (ADR-006, sección 1): el navegador valida
para ayudar a Julio; RLS decide **quién** puede; las restricciones y funciones
de Postgres deciden si el dato **tiene sentido**. Cada rechazo vuelve con su
código: 400, 401, 403, 404, 405, 409 o 503.

## ¿Qué hago para asegurarme de que las transacciones de inicio a fin sean íntegras?

ADR-006, sección 3:

- **Una transacción** por operación: `emitir_factura` asigna el número, guarda
  líneas y pagos, descuenta existencias y anota el aviso, todo o nada.
- **Clave de idempotencia** (RN-43) y **borrador** (RN-44): un reintento no
  duplica la factura.
- **Compensación** entre Storage y la base: si el producto no se guarda, se
  borran las fotos recién subidas.
- **Outbox**: el correo se anota en la misma transacción y se envía después.
- **Copia del emisor** en cada factura (RN-42): el comprobante no cambia.

## ¿Cómo implemento el patrón productor-consumidor?

ADR-005, funcionando con correo real:

- **Productor:** un disparador anota el aviso en la tabla `avisos` cuando las
  existencias llegan a 0, en la misma transacción que la venta.
- **Cola:** la tabla `avisos` (pendiente, enviado, fallido, revisado).
- **Consumidor:** `/api/avisos` en Vercel, despertado por GitHub Actions cada
  30 minutos; toma avisos con `for update skip locked` y envía con Resend.
- **Idempotente:** `Idempotency-Key` en el correo y "anotar solo si sigue
  pendiente".
- **Reintentos con espera creciente** (5 min, 30 min, 2 h, 6 h, 24 h) y **cola
  de fallidos (DLQ)** visible en el inventario.

## Identificar qué scripts deben ser idempotentes

ADR-006, sección 4: las 13 migraciones y `instalacion-completa.sql` (CI las
corre dos veces seguidas), la semilla del administrador, `emitir_factura`, el
consumidor de avisos, marcar un aviso revisado y el export del esquema. Y qué
no lo es a propósito: anular una factura dos veces.

## La carpeta de migraciones

`supabase/migraciones/` tiene los scripts numerados, todos idempotentes, con
las semillas (categorías y datos del negocio). `supabase/instalacion-completa.sql`
los junta en uno. La semilla del administrador está aparte
(`supabase/semillas/administrador.sql`) porque las credenciales reales nunca
van al repositorio. El ambiente en Docker (siguiente sección) corre esas mismas
migraciones y además una semilla de prueba con la cuenta del profesor.

## Límites en Vercel y Supabase para que no duela la billetera

Todo está en **planes gratuitos sin tarjeta registrada**: al llegar a un
límite el servicio se detiene o se pausa, pero no cobra.

| Servicio | Plan | Qué pasa al llegar al límite |
|---|---|---|
| Vercel | Hobby | Se detiene lo que pase del límite; no hay cobro |
| Supabase | Free | El proyecto se pausa (también tras una semana sin uso); no hay cobro |
| Resend | Free (3,000 correos al mes, 100 al día) | Deja de enviar hasta el siguiente día o mes |
| GitHub Actions | Gratis | La tarea de avisos corre 48 veces al día (cada corrida cuenta como 1 minuto, unos 1,440 al mes): gratis en un repositorio público y dentro de los 2,000 minutos del plan gratis si fuera privado |

Para la presentación: no agregar una tarjeta ni pasar a un plan pago. Si algún
día se pasa a Vercel Pro o Supabase Pro, se activa el límite de gasto (spend
cap) de cada uno antes de nada.

## Ambientes de prueba ("mire inge, aquí está todo mi proyecto en este Docker")

Con clonar el repositorio y correr `npm install` y `npm run docker:subir`, el
proyecto completo corre en Docker sin la base real (README, "Ambiente de
prueba en Docker").

- **Base, login, API y fotos:** el Supabase CLI levanta los mismos servicios
  que Supabase en la nube (`supabase/config.jsonc`). No se imitan a mano.
- **Cómo se arma la base:** `instalacion-completa.sql` (todas las migraciones,
  idempotentes) y después `supabase/semillas/prueba.sql`: la cuenta
  `profesor@dazzan.local` y 13 productos de ejemplo.
- **La tienda:** un contenedor nginx en el puerto 8080 (`compose.yaml`). El
  código es el mismo que en Vercel; solo cambia `assets/js/entorno.js`, el
  archivo que dice a qué Supabase conectarse.
- **Por qué es seguro publicar la contraseña de prueba:** la cuenta solo existe
  en la base local de quien levanta el ambiente. La semilla se niega a correr
  en una base con usuarios reales, y CI lo prueba.
- **Evidencia:** CI instala la base desde cero con la semilla dos veces y
  revisa la cuenta, los 13 productos y la protección.

| Ambiente | Base | Para qué |
|---|---|---|
| Producción | Supabase en la nube | Julio y sus clientes |
| Preview de cada PR (Vercel) | La misma de producción | Ver un cambio antes de mergear |
| Docker local | Supabase en Docker | El profesor y las pruebas de carga |
| CI | Postgres vacío | Pruebas automáticas de cada cambio |
