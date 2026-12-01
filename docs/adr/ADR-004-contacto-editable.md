# ADR-004 — El contacto de la tienda se edita desde el panel

**Fecha:** 2026-11-30
**Estado:** Aceptada
**Decide:** Michael Salgado Leiva
**Relacionada:** ADR-001, ADR-003, RF-30, RF-37, RN-41, DT-P8

---

## Contexto

El número de WhatsApp, el enlace de "Cómo llegar", la dirección y las redes
sociales estaban escritos en el código: el número aparecía en 7 lugares
(`config.js`, `index.html`, `404.html`). Si Julio cambia de número o de local,
la tienda sigue mandando a los clientes al dato viejo hasta que Michael edite
el código y publique. RF-30 ya deja editar los datos de la factura; el
contacto de la tienda tiene que salir del mismo lugar.

## Atributos de calidad

| Atributo | Qué se pide aquí |
|---|---|
| Modificabilidad | El dueño cambia un dato una vez y cambia en todos los botones, sin programador. |
| Disponibilidad | Si la base no responde, la tienda sigue teniendo botones que funcionan. |
| Seguridad | El visitante lee solo el contacto; el RTN, la razón social y el número de factura siguen privados. Un enlace no puede ser `javascript:`. |
| Rendimiento | Una sola petición pequeña más por visita, en paralelo con el catálogo. |
| Probabilidad de prueba | Las reglas de formato se prueban sin navegador ni base. |

## Alternativas consideradas

1. **Dejar los datos en el código.** Cero piezas nuevas, pero cada cambio
   depende de Michael. Descartada: es justo lo que se quiere evitar.
2. **Dar permiso de lectura de la tabla `configuracion` al visitante.**
   Sencillo, pero un permiso de columnas mal puesto expone el RTN y el número
   de factura, y PostgREST deja pedir `select=*`. Descartada por seguridad.
3. **Una vista pública `contacto_publico`.** Expone solo las columnas de
   contacto, pero una vista que se salta RLS aparece como error de seguridad
   en el asesor de Supabase y confunde a quien la mantenga. Descartada.
4. **Una función `contacto_publico()` que devuelve solo el contacto.**
   Explícita: el visitante solo puede ejecutar esa función, no leer la tabla.
   Igual que `es_administrador()` en la migración 002. **Elegida.**
5. **Un endpoint en Vercel (`/api/contacto`) con la llave secreta.** Funciona,
   pero agrega un servidor, una llave secreta y un punto de falla más para
   leer seis textos. Descartada por KISS.

## Decisión

Migración `009` (idempotente) agrega `whatsapp`, `enlace_mapa`, `tiktok` y
`facebook` a `configuracion`, convierte el Instagram guardado a enlace y crea
`contacto_publico()`, que el visitante puede ejecutar. La base además
rechaza un WhatsApp que no tenga 8 dígitos y cualquier enlace que no empiece
con `https://`.

La tienda pide el contacto al cargar. Si llega y es válido, cambia los
enlaces de la página; si no llega o un enlace no cumple las reglas, se quedan
los enlaces escritos en el HTML (respaldo). Las reglas de formato (RN-41)
viven en `dominio/contacto.js` y se aplican dos veces: en el panel antes de
guardar y en la tienda antes de usar un dato.

```mermaid
flowchart LR
  Julio["Julio en /admin/negocio"] -- "PATCH con sesión (RLS: administrador)" --> Tabla[("configuracion")]
  Visitante["Visitante en la tienda"] -- "GET rpc/contacto_publico (clave pública)" --> Funcion["contacto_publico()"]
  Funcion -- "solo dirección, WhatsApp y enlaces" --> Tabla
  Funcion --> Dominio["dominio/contacto.js valida"]
  Dominio -- "válido" --> Botones["Botones de la tienda"]
  Dominio -- "inválido o sin red" --> Respaldo["Enlaces del HTML"]
```

## Consecuencias

- Julio cambia el número, la dirección o una red y se nota en la próxima
  visita de cada cliente. Quien tiene la página abierta lo ve al recargar.
- Se cierra DT-P8 (número repetido en el código): el número del HTML y de
  `config.js` queda solo como respaldo.
- Sin internet o con Supabase caído, la tienda usa el respaldo del HTML. Si
  Julio ya cambió de número, ese respaldo queda viejo hasta que Michael lo
  actualice; es un riesgo aceptado porque sin internet tampoco se envía un
  WhatsApp.
- La petición no se guarda en el service worker: es un POST/GET a otro
  dominio y el respaldo ya cubre el caso sin red (YAGNI).
- Una petición más por visita. No se mide todavía: es una fila; si el panel
  de Supabase mostrara carga, el primer paso sería caché, no más servidores.
