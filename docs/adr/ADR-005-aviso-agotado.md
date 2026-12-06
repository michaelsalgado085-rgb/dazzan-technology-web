# ADR-005 — Aviso por correo cuando un producto se agota (productor-consumidor)

**Fecha:** 2026-12-05
**Estado:** Aceptada
**Decide:** Michael Salgado Leiva
**Relacionada:** ADR-001, ADR-003, RF-38, RN-45, módulo 7

---

## Contexto

Julio quiere enterarse cuando un producto se queda sin existencias, para
reponerlo o sacarlo de la tienda. Las existencias bajan dentro de
`emitir_factura` (una transacción) o cuando Julio edita el producto. Mandar
un correo es lento y puede fallar (el proveedor no responde, la llave
vence): si se hiciera dentro de la venta, un correo caído atrasaría o
rompería la factura. Es trabajo **no crítico** y va fuera del camino de la
venta.

## Atributos de calidad

| Atributo | Qué se pide aquí |
|---|---|
| Disponibilidad de la venta | Facturar nunca espera al correo ni falla por él. |
| Confiabilidad del aviso | Un aviso no se pierde aunque el correo falle; se reintenta y, si no hay forma, queda a la vista. |
| Consistencia | Si la factura se deshace, no queda aviso; si la factura sale, el aviso existe. |
| Seguridad | Las llaves del correo y de la base viven solo en el servidor (Vercel). |
| Costo | Cero: plan gratuito de Resend (3,000 correos al mes) y de GitHub Actions. |
| Probabilidad de prueba | La regla de reintentos y el correo se prueban sin red. |

## Alternativas consideradas

1. **Enviar el correo dentro de `emitir_factura`.** Simple, pero acopla la
   venta al proveedor de correo: si Resend tarda, la factura tarda; si falla,
   ¿se deshace la venta? Descartada.
2. **Enviar desde el navegador de Julio al emitir.** La llave del correo
   quedaría en el navegador, y si Julio cierra la app el aviso se pierde.
   Descartada (M7: llaves de APIs externas solo en el servidor).
3. **Cola en la base (patrón outbox) + consumidor en Vercel, despertado por
   GitHub Actions cada 30 minutos.** Un disparador anota el aviso en la
   tabla `avisos` dentro de la misma transacción que baja las existencias; un
   proceso aparte lo envía. **Elegida.**
4. **Cola en la base + consumidor dentro de Postgres (pg_cron + pg_net).**
   Todo en Supabase, pero pg_net responde después, en otra tabla, y los
   reintentos y las pruebas en CI se complican. Descartada por KISS.
5. **Cron de Vercel.** En el plan gratuito solo corre una vez al día: un
   aviso podría tardar 24 horas. Descartada.

## Decisión

- **Productor:** el disparador `productos_avisan_agotado` (migración 012)
  inserta en `avisos` cuando `stock` pasa de 1 o más a 0. Corre en la misma
  transacción que la venta o la edición: si esta se deshace, el aviso
  también. Si el cambio vino de una factura, guarda su número.
- **Cola:** la tabla `avisos`, con estado `pendiente`, `enviado`, `fallido` o
  `revisado`, número de intentos y hora del próximo intento.
- **Consumidor:** `POST /api/avisos` en Vercel. Solo responde a quien trae
  el secreto `AVISOS_SECRETO` (401 si no; 405 si no es POST). Toma los
  pendientes con `tomar_avisos()`, que los **reserva** 10 minutos con
  `for update skip locked`: dos corridas a la vez no toman el mismo aviso.
- **Idempotencia:** el correo va a Resend con `Idempotency-Key: aviso-<id>`,
  así que si el consumidor se cae después de enviar y antes de marcarlo, el
  reintento no manda un segundo correo. Marcar `enviado` solo cambia avisos
  que siguen `pendiente`.
- **Reintentos con espera creciente:** 5 minutos, 30 minutos, 2 horas,
  6 horas y 24 horas (`dominio/avisos.js`, en `config.js`).
- **DLQ y alerta:** después del último reintento el aviso queda `fallido` y
  el inventario del panel lo muestra hasta que Julio toque "Entendido"
  (pasa a `revisado`). Si el consumidor mismo falla, la corrida de GitHub
  Actions queda en rojo y GitHub le manda un correo a Michael.

```mermaid
flowchart LR
  Venta["emitir_factura o edición<br/>(una transacción)"] -- "stock pasa a 0" --> Disparador["disparador<br/>productos_avisan_agotado"]
  Disparador -- "insert, misma transacción" --> Cola[("avisos<br/>pendiente")]
  Reloj["GitHub Actions<br/>cada 30 min"] -- "POST + secreto" --> Consumidor["/api/avisos<br/>(Vercel)"]
  Consumidor -- "tomar_avisos()<br/>skip locked" --> Cola
  Consumidor -- "Idempotency-Key" --> Resend["Resend"] --> Correo["dazzantech@gmail.com"]
  Consumidor -- "falló: reintento con espera" --> Cola
  Cola -- "6 fallos: fallido (DLQ)" --> Panel["Aviso en el inventario"]
```

## Consecuencias

- La venta queda igual de rápida: el disparador solo hace un `insert`.
- El aviso llega como máximo ~30 minutos después (GitHub puede atrasar las
  corridas programadas unos minutos).
- Tres secretos en Vercel (`RESEND_API_KEY`, `SUPABASE_SECRET_KEY`,
  `AVISOS_SECRETO`) y uno en GitHub (`AVISOS_SECRETO`). Ninguno en el código.
- Mientras se use el remitente de prueba de Resend, solo se puede enviar al
  correo con el que se creó la cuenta: por eso la cuenta se crea con
  `dazzantech@gmail.com`.
- GitHub desactiva las tareas programadas de un repositorio sin actividad
  por 60 días; si eso pasa, se reactivan con un clic en la pestaña Actions.
- Una tabla y una relación más: `docs/db-export.json` pasa a 8 tablas y 7
  llaves foráneas.
