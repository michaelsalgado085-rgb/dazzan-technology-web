# Pendientes

Lo que está anotado para hacer, para que no se pierda en los chats. Cuando algo
se termina, se quita de aquí: el historial de Git guarda cómo se resolvió.

Última revisión completa: 12 de noviembre de 2026.

---

## 1. Cambios al código que ya decidió el cliente

El 12 de noviembre Julio envió su factura, sus condiciones de garantía y
respondió dos rondas de preguntas. Lo que quedó mal en lo ya construido (el ISV
sumado al total y la garantía de 6 meses) se corrigió ese mismo día. Queda lo
nuevo.

### RC-07 — Factura con garantía desde el panel
**Hecho.** RF-23 a RF-29 se publicaron entre el 22 y el 29 de noviembre. La
factura impresa sigue la plantilla del cliente con los cambios que él mismo
pidió después: datos del emisor en lugar de datos fiscales (RN-16), sin
descuento sobre el total (RN-13) y el correo al pie (DT-18). RF-30 (datos del
negocio y próximo número) quedó construido el 30 de noviembre. Falta saber en
qué número va el talonario de papel de Julio para ponerlo como próxima factura.

### RC-04 — Restricción de diseño: el panel se usa sin capacitación
Hoy solo Julio usa el sistema; ha dicho que le gustaría contratar a alguien.
- La pantalla principal del panel es un buscador. Sin menú ni tablero.
- De buscar el equipo a tener la factura lista: un clic.
- Las etiquetas usan las mismas palabras que la factura del cliente.
- No se construyen pantallas de usuarios, invitaciones ni permisos (YAGNI). Sí
  se deja la columna `rol` en perfiles y quién emitió cada factura.

---

## 2. Reglas de negocio

Todas las reglas de la factura quedaron confirmadas por el cliente el 12 de
noviembre y están en `REQUISITOS.md`, RN-08 a RN-18. No queda ninguna por
confirmar. Antes de programar una regla nueva, se confirma (R-09).


---

## 3. Deuda técnica

### DT-P1 — Partir `assets/css/base.css`
El archivo pasó de 594 a unas 900 líneas. El límite de `ESTANDARES.md` es ~200.
Se parte en `base.css`, `catalogo.css`, `cotizacion.css` y `portada.css`. Lo
escribe Michael; es la evidencia R-02 de la bitácora. Prioridad media: no
afecta la nota de forma directa, pero es el único archivo que viola SRP.

### DT-P3 — Imágenes de los productos
Resuelto el 23 de noviembre con RF-33: Julio sube sus propias fotos desde el
panel (RN-33). La tarjeta muestra la portada y el carrusel las demás.

### DT-P4 — Alcance de la cobertura
El entregable 6 exige 60% de líneas. Falta `vitest.config.js` con
`coverage.include` y decidir si `main.js` y `revelar.js` se excluyen o se
prueban con jsdom. La decisión se registra en `DECISIONES.md`.

### DT-P8 — El número de WhatsApp está repetido
**Resuelto el 30 de noviembre (ADR-004).** El número sale de la base y Julio lo
cambia en el panel; lo escrito en `CONFIG.WHATSAPP`, `index.html` y `404.html`
queda solo como respaldo para cuando no hay conexión. Si Julio cambia de
número, conviene actualizar también ese respaldo en el siguiente PR.

### DT-P9 — Versionado semántico
`package.json` sigue en `0.1.0`. Subir a `0.2.0` y dejar dicho en
`CONTRIBUTING.md` cuándo se sube. `api/health.js` lee esa versión.

### DT-P10 — Pruebas de integración y E2E
Hoy hay solo unitarias. Con Supabase hacen falta algunas de integración contra
la API real y un par de E2E del flujo crítico: entrar al panel, emitir una
factura, y comprobar que el panel no entrega contenido sin sesión.

### DT-P11 — Plan de rollback
Al publicar, documentar en el README cómo se revierte un despliegue en Vercel y
cómo se reactiva el proyecto de Supabase si se pausa por inactividad.

### DT-P12 — La regla de tildes de `ESTANDARES.md` contradice a los documentos
La regla dice que los documentos de `docs/` van sin tildes, pero siete de los
nueve están escritos con tildes, incluido `REQUISITOS.md`. La regla está mal,
no los documentos: lo que va sin tildes son los identificadores. Corregir la
tabla de `ESTANDARES.md`.

### DT-P13 — `robots.txt` anuncia la ruta del panel
`Disallow: /admin` impide que el buscador lea un `noindex` y además publica la
ruta. Propuesta: quitar esa línea y poner `noindex` en el login y en el panel.
Pendiente de decisión.

### DT-P14 — Auditoría de las pruebas existentes
Las pruebas escritas hasta el 11 de noviembre son especificación circular
(R-09). Las de totales, garantía, stock y existencias ya se rehicieron desde
las reglas confirmadas y se comprobaron con mutantes. Falta revisar igual las
de `catalogo`, `utils` y las dos vistas.

---

### DT-P15 — El modo oscuro forzado vuelve ilegible el botón principal
Detectado el 12 de noviembre en una captura de Opera GX con "forzar páginas
oscuras": el texto de "Ver el catálogo" pasa de carbón a blanco sobre el verde
#90FE69, que es el contraste de 1.3:1 que la marca prohíbe. Samsung Internet
tiene un modo oscuro que hace lo mismo y es común entre los clientes del
negocio. Qué hacer: probar en un teléfono Samsung real; declarar
`color-scheme` en el CSS y en un `<meta>`, y si el navegador lo ignora, decidir
entre diseñar un modo oscuro propio o cambiar el botón a un color que aguante
la inversión. Verificar el arreglo en el teléfono, no solo en la computadora.

---

## 4. Infraestructura

| Paso | Estado |
|---|---|
| Archivos de despliegue (`vercel.json`, 404, robots, sitemap, healthcheck) | En `main` |
| Publicar en Vercel | Hecho el 12 de noviembre: `https://dazzan-technology-web.vercel.app` |
| Verificar en vivo headers, 404 y `/api/health` | Hecho; los confirmó el verificador del entregable 3 |
| Crear el proyecto en Supabase | Hecho el 17 de noviembre (`dazzan-technology`, East US) |
| Esquema: `categorias`, `productos`, `configuracion`, `perfiles`, `facturas`, `factura_lineas`, `factura_pagos` | Aplicado en Supabase el 20 de noviembre. Todo cambio nuevo va en una migración `005` en adelante |
| Registro público de usuarios desactivado en Supabase | Hecho el 22 de noviembre |
| Repositorio de productos en Supabase y su fábrica | Hecho; el catálogo lee Supabase desde el 23 de noviembre |
| Políticas RLS y sus pruebas | En `supabase/`; CI las corre contra Postgres |
| Usuarios administradores (Julio y Michael) con su perfil | Hecho el 22 de noviembre, a mano en Supabase: el correo no va en el repositorio |
| Login y protección de `/admin` | Publicado el 22 de noviembre (DT-16) |
| Carga del inventario desde el panel (RF-23) | Publicado el 22 de noviembre |
| Migración `005` (eliminar productos nunca vendidos) | Aplicada el 22 de noviembre |
| Fotos con portada y carrusel (RF-33) | Publicado el 23 de noviembre |
| Borrador del formulario, saludo por hora y panel en computadora (RF-34 a RF-36) | Publicado el 23 de noviembre |
| Búsqueda por especificaciones, nuevos órdenes, descripción por condición y portada cuadrada | Publicado el 25 de noviembre |
| Emitir factura desde el panel (RF-24, RF-25, RF-27) | Publicado el 25 de noviembre |
| Imprimir factura y garantía (RF-26) | Publicado el 28 de noviembre; plantilla del negocio el 28 y 29 de noviembre |
| Migración `007` (detalle de especificaciones en la línea de factura) | Aplicada el 1 de diciembre (el export del esquema mostró que faltaba) |
| Migración `008` (correo y razón social del negocio) | Aplicada el 29 de noviembre |
| Historial, reimprimir y anular facturas (RF-28, RF-29) | Publicado el 28 de noviembre |
| Datos del negocio y número de la próxima factura (RF-30) | Publicado el 30 de noviembre |
| Migración `009` (contacto de la tienda y `contacto_publico()`) | Aplicada el 30 de noviembre |
| Contacto de la tienda editable desde el panel (RF-37) | Publicado el 30 de noviembre |
| Migración `010` (cada factura guarda los datos del emisor, RN-42) | Aplicada el 1 de diciembre |
| Migración `006` (columna `fotos`, bucket `productos` y sus políticas) | Aplicada el 23 de noviembre |
| Catálogo público leyendo Supabase | Hecho el 23 de noviembre. El service worker guarda la lectura pública para que la tienda funcione sin internet |
| Tarea programada que consulta `/api/health` para vigilar el sitio y evitar la pausa por inactividad | Pendiente |
| `docs/db-export.json` generado con `supabase/scripts/exportar-esquema.sql` desde la base real | Hecho el 1 de diciembre; volver a generarlo si cambia el esquema |
| Migraciones 001 a 010 idempotentes, `instalacion-completa.sql` y semilla del administrador (módulo 7) | Hecho el 3 de diciembre; CI instala la base dos veces desde cero |
| Migración `011`: factura idempotente con clave (RN-43, módulo 7) | Aplicada en Supabase el 3 de diciembre |
| Borrador de la factura a medio llenar, con su clave (RN-44) | Construido el 3 de diciembre |
| Fotos sueltas: si una foto no sube o la base rechaza el producto, se borran las recién subidas; si se corta la red se conservan (módulo 7) | Hecho el 5 de diciembre; `supabase/scripts/fotos-sueltas.sql` lista las que ya existían |
| `/api/health` revisa la base de datos: 200 si responde, 503 si no (módulo 7) | Hecho el 5 de diciembre |
| Aviso de producto agotado: productor-consumidor con cola, reintentos y DLQ (RN-45, ADR-005, módulo 7) | Construido el 5 de diciembre; migración 012 aplicada el 6; falta crear la cuenta de Resend y los secretos (docs/avisos.md) |
| Migración `013`: permisos del consumidor de avisos (service_role) | El consumidor recibía 403; aplicada el 6 de diciembre |
| Migración `014`: especificaciones en `json` para guardar su orden (RN-46) | Aplicada el 8 de diciembre; `docs/db-export.json` actualizado |
| Ambiente de prueba en Docker (RF-31, notas de la defensa) | Construido el 8 de diciembre; probado en Windows con Docker Desktop; ahí corre la prueba de carga |
| Migración `015`: número correlativo de las cotizaciones (RF-39, ADR-007) | Aplicada el 12 de diciembre; `docs/db-export.json` actualizado |
| Migración `017`: productos escritos a mano en la factura (RN-56) | Pendiente de aplicar en Supabase y exportar el esquema |
| `pantalla-factura.js` quedó en 216 líneas (el límite es ~200) | Resuelto el 15 de diciembre: la edición de líneas pasó a `edicion-linea-factura.js` (RN-57); quedó en 205 |
| Cotización para empresas (RF-39) | Encendida el 14 de diciembre. Falta borrar el flag `COTIZACION_EMPRESA` en el próximo cambio de esa pantalla |
| ADR-006 con las respuestas del módulo 7 (peticiones inválidas, DoS, integridad, idempotencia) y caché de 10 s en `/api/health` | Hecho el 6 de diciembre |
| Prueba de carga (módulo 7) contra una copia de la base | Hecha el 14 de diciembre con k6 en Docker: p95 de 4.39 ms con 100 visitantes, 0 % de errores, 100 % de intrusos rechazados (ADR-006, sección 5) |
| Respaldo de los datos | Pendiente |
| Manifest y service worker | Hecho; caché `dazzan-v2` |
| SonarCloud | Pendiente |

## 5. Decisiones sin tomar

### DP-3 — Autorización fiscal
**Resuelta el 29 de noviembre:** el cliente pidió quitar los datos fiscales de
la factura (RN-16).

## 6. Herramientas

### HP-1 — `CLAUDE.md` para Claude Code
Claude Code corre en la terminal y puede ejecutar pruebas y commits, pero
arranca de cero en cada sesión. Si se llega a usar, escribir un `CLAUDE.md` con
el stack, los estándares, los principios y las reglas de Git.

---

## 7. Estado de los entregables

Numeración nueva de la plataforma (18 entregables, desde el 19 de noviembre).
Cómo se envían: cada entregable se deja listo y se envía cuando el ingeniero
activa el XP doble, porque el XP se gana una sola vez por sección. Si en la
semana 9 no se ha activado, se envía igual.

| # | Entregable | Estado |
|---|---|---|
| 1 | Cliente real y feature | Aprobado. El texto describe la factura, que todavía no existe |
| 2 | Repositorio | Aprobado 100/100 |
| 3 | Refactor con Clean Code | Aprobado 100/100 |
| 4 | Flujo Git | Aprobado 100/100 |
| 5 | SOLID | Aprobado 100/100 |
| 6 | Tests unitarios | Aprobado 100/100 |
| 7 | Arquitectura: C4 y ADRs | Aprobado 80/100 |
| 8 a 18 | Publicado, modelo de datos, PWA, seguridad, calidad, CI y demás | Bloqueados por módulo |

### Qué cambió desde que se aprobaron (ADR-003, 19 de noviembre)

Los archivos se movieron a capas. Antes de volver a verificar un entregable
aprobado, actualizar lo que declara:

- **3:** `assets/js/cotizacion.js` ahora es `assets/js/dominio/cotizacion.js`.
  El commit `2682dbf` modificó la ruta vieja, así que al re-verificar conviene
  declarar otro refactor, por ejemplo la extracción de WhatsApp a
  `assets/js/adaptadores/salida/whatsapp.js`.
- **5:** la ruta pasa a `assets/js/dominio/cotizacion.js`; `calcularTotal`
  sigue ahí.
- **6:** `tests/cotizacion.test.js` pasó de 19 a 16 casos: las pruebas del
  mensaje y del enlace se mudaron a `tests/whatsapp.test.js`.
- **7:** el texto del ADR-1 puede mencionar ya el repositorio (ADR-003).
- **10 (PWA):** el cache ahora se llama `dazzan-v2`.
- **8 y 11:** volver a verificar cuando existan el login y el panel.
