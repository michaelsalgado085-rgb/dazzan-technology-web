# ADR-007 — Cotización para empresas: numerada pero sin guardarse

**Fecha:** 2026-12-12
**Estado:** Aceptada
**Decide:** Michael Salgado Leiva, con las respuestas de Julio
**Relacionada:** ADR-001, RF-39, RN-49 a RN-53, módulos 7 y 8

---

## Contexto

Julio cotiza a empresas que le piden laptops o accesorios. Llena la
cotización, la guarda en PDF y la manda por WhatsApp o por correo. Pidió un
número correlativo (COT-0001) y fecha, pero **no** necesita volver a ver las
cotizaciones después: solo la factura importa para el negocio y para el SAR.

## Atributos de calidad

| Atributo | Qué se pide aquí |
|---|---|
| Simplicidad (KISS, YAGNI) | Nada que Julio no pidió: ni historial ni búsqueda de cotizaciones. |
| Integridad del número | Dos cotizaciones nunca llevan el mismo número, aunque se hagan a la vez desde dos teléfonos. |
| Privacidad | No se acumulan en la base datos de empresas que no compraron. |

## Opciones

1. **Guardar cada cotización** en tablas propias (como las facturas). Da
   historial, pero agrega dos tablas, sus políticas, pruebas y pantallas que
   Julio no va a usar.
2. **Número calculado en el navegador** (fecha y hora, o un contador en el
   teléfono). Sin base de datos, pero dos teléfonos pueden repetir número y
   no hay correlativo de verdad.
3. **Solo un contador en la base** y la cotización vive en el navegador
   hasta que se imprime.

## Decisión

Opción 3. La migración 015 agrega `proxima_cotizacion` a `configuracion`, la
misma fila que ya guarda el próximo número de factura, y la función
`tomar_numero_cotizacion()`:

- Solo el administrador la puede usar (`es_administrador()`; anon no tiene
  permiso de ejecutarla).
- Toma el número y deja listo el siguiente en una sola sentencia `UPDATE`,
  que bloquea la fila: dos peticiones simultáneas reciben números distintos.
- Un número tomado no se devuelve, aunque la cotización no se imprima. Es
  la misma idea que con las facturas: un hueco en la numeración es
  aceptable, un número repetido no.

Mientras se llena, la cotización se guarda como borrador en el navegador
(como la factura, RN-44), así un cierre accidental no hace perder lo escrito.

## Consecuencias

- **A favor:** una columna y una función, con sus pruebas. Nada de datos de
  clientes que no compraron. El Docker y la instalación completa la reciben
  solos.
- **En contra:** si Julio pierde un PDF, no hay copia en el sistema: tiene
  que hacer otra cotización (con otro número).
- **Si cambia:** si Julio pide historial de cotizaciones, se agrega la
  opción 1 sobre este mismo contador.
