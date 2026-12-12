# Arquitectura

Documento de arquitectura de la plataforma web de Dazzan Technology, en los
tres primeros niveles del modelo C4: contexto, contenedores y componentes.

**Estado al 19 de noviembre de 2026.** Este documento describe la arquitectura
objetivo. No todo está construido todavía. La tabla siguiente separa lo que ya
corre de lo que está decidido pero pendiente, para que nadie lea el diagrama
como si fuera un inventario de lo que existe hoy.

| Pieza | Estado |
|---|---|
| Catálogo público, filtros, búsqueda y lista de cotización | Construido |
| Dominio, casos de uso y adaptadores en arquitectura hexagonal, con 152 pruebas | Construido |
| Integración continua en GitHub Actions | Construido |
| Despliegue en Vercel (headers, 404, healthcheck, PWA) | Publicado |
| Esquema de Supabase con RLS y 41 pruebas SQL | Construido, sin aplicar |
| Autenticación y portal privado | Pendiente |
| Factura y hoja de garantía imprimibles | Pendiente |

---

## Nivel 1 — Contexto

Quién usa el sistema y con qué sistemas externos habla.

```mermaid
flowchart TB
  comprador["<b>Comprador</b><br/><i>persona</i><br/>Busca una computadora usada.<br/>Entra desde el teléfono, con internet inestable."]
  julio["<b>Julio, administrador</b><br/><i>persona</i><br/>Dueño del local. Carga inventario<br/>y emite la factura de cada venta."]

  dazzan["<b>Plataforma Dazzan Technology</b><br/><i>sistema</i><br/>Catálogo público, panel de administración<br/>y factura con garantía imprimible."]

  supabase["<b>Supabase</b><br/><i>sistema externo</i><br/>Postgres, autenticación y RLS"]
  whatsapp["<b>WhatsApp</b><br/><i>sistema externo</i><br/>Donde se cierra la venta"]
  impresora["<b>Impresora del local</b><br/><i>sistema externo</i><br/>Imprime la factura y, al reverso,<br/>la garantía. Una cara por vez."]

  comprador -->|"Consulta el catálogo<br/>y arma su lista"| dazzan
  julio -->|"Carga inventario<br/>y emite facturas"| dazzan
  dazzan -->|"Lee y escribe<br/>HTTPS / REST"| supabase
  dazzan -->|"Arma el mensaje<br/>con la cotización"| whatsapp
  dazzan -->|"Envía la factura<br/>y la garantía"| impresora

  classDef persona fill:#08427b,stroke:#052e56,color:#fff
  classDef sistema fill:#1168bd,stroke:#0b4884,color:#fff
  classDef externo fill:#999,stroke:#6b6b6b,color:#fff
  class comprador,julio persona
  class dazzan sistema
  class supabase,whatsapp,impresora externo
```

El datáfono del local no aparece porque no interviene: es uno de los medios de
pago y no guarda relación con la factura (RN-09). El cobro ocurre fuera del
sistema; lo que el sistema registra es con qué método se pagó.

---

## Nivel 2 — Contenedores

Las piezas desplegables y cómo se comunican.

```mermaid
flowchart TB
  subgraph navegador["Navegador del usuario"]
    spa["Sitio estático<br/>HTML + CSS + JS ES6<br/>Sin framework ni empaquetador"]
    sw["Service worker<br/>Cache de la carcasa<br/><i>pendiente</i>"]
  end

  subgraph vercel["Vercel"]
    cdn["Archivos estáticos<br/>HTTPS, headers de seguridad"]
    api["Funciones serverless<br/>/api/health<br/><i>pendiente</i>"]
  end

  subgraph sb["Supabase"]
    pg[("Postgres<br/>productos, clientes,<br/>facturas, perfiles")]
    auth["Auth<br/>sesión del administrador"]
    rls["Políticas RLS<br/>lectura pública,<br/>escritura solo admin"]
  end

  wa["WhatsApp"]
  imp["Impresora del local"]

  spa -->|descarga| cdn
  spa -->|"fetch, REST"| pg
  spa -->|"inicia sesión"| auth
  spa -->|"abre enlace"| wa
  spa -->|"window.print()"| imp
  sw -.->|"sirve sin red"| spa
  api -->|consulta| pg
  pg --- rls
  auth --- rls
```

El navegador habla con Supabase directamente por su API REST, sin servidor
propio en medio. Lo que protege los datos no es una capa intermedia sino las
políticas RLS de Postgres, que se aplican del lado del servidor y no se pueden
esquivar desde el cliente. Esa es la razón de que la llave pública pueda viajar
al navegador sin que eso sea una fuga.

---

## Nivel 3 — Componentes del sitio

Arquitectura hexagonal (ADR-003): el dominio en el centro y todas las
dependencias apuntando hacia él.

```mermaid
flowchart LR
  subgraph entrada["Adaptadores de entrada — la pantalla"]
    main["main.js<br/>raíz de composición"]
    vistas["vista-producto.js<br/>vista-cotizacion.js"]
    avisos["conexion.js · revelar.js<br/>registrar-sw.js"]
  end

  subgraph casos["Casos de uso"]
    cargar["cargar-catalogo.js"]
    emitir["emitir-factura.js"]
  end

  subgraph dominio["Dominio — reglas puras"]
    catalogo["catalogo.js"]
    producto["producto.js"]
    cotizacion["cotizacion.js"]
    factura["factura.js"]
  end

  subgraph salida["Adaptadores de salida"]
    repo["repositorio-productos-json.js"]
    whatsapp["whatsapp.js"]
  end

  main --> cargar
  main --> vistas
  main --> avisos
  main --> repo
  main --> whatsapp
  vistas --> producto
  vistas --> cotizacion
  cargar --> catalogo
  emitir --> factura
  repo -. "cumple el puerto<br/>RepositorioProductos" .-> cargar
  whatsapp --> cotizacion
```

`config.js` y `utils.js` son compartidos: los usan todas las capas y ellos no
importan ninguna.

**La regla de dependencia.** El dominio no importa nada de afuera: ni
pantallas, ni red, ni base de datos, ni WhatsApp. Los casos de uso conocen el
dominio y declaran los puertos que necesitan; los adaptadores los cumplen.
`tests/arquitectura.test.js` lo comprueba en cada PR.

**La raíz de composición.** `main.js` es el único lugar que decide qué
adaptador cumple cada puerto. Pasar el catálogo de JSON a Supabase es cambiar
una línea ahí.

**Las reglas de la factura** están en `dominio/factura.js`. La base de datos
conserva sus restricciones solo como respaldo ante concurrencia y acceso
directo a la API (ADR-003, DT-13).

---

## Flujo principal: la venta con factura y garantía

Es el recorrido que justifica el proyecto. Hoy Julio arma cada factura a mano
en una plantilla y escribe todos los datos del equipo.

```mermaid
sequenceDiagram
  actor J as Julio
  participant P as Panel privado
  participant S as Supabase
  participant I as Impresora

  J->>P: Inicia sesión
  P->>S: Valida credenciales
  S-->>P: Sesión activa
  J->>P: Busca el equipo por modelo
  P->>S: Consulta productos disponibles
  S-->>P: Resultados
  J->>P: Selecciona la unidad
  P->>P: Precarga descripción, modelo, precio y plazo de garantía
  J->>P: Escribe el cliente, el descuento si hay y el método de pago
  J->>P: Confirma la venta
  P->>S: Guarda la factura con su correlativo y descuenta existencias
  S-->>P: Confirmación
  J->>P: Imprimir factura
  P->>I: Abre el diálogo de impresión con el frente
  J->>I: Voltea la hoja
  J->>P: Imprimir garantía
  P->>I: Abre el diálogo de impresión con el reverso
  Note over P,I: La impresora del local imprime una cara por vez.<br/>Por eso son dos trabajos de impresión separados.
```

El producto vendido no se borra. Si se borrara, la factura guardada se quedaría
apuntando a un registro inexistente y Julio no podría consultarla cuando el
cliente vuelva a reclamar la garantía. Está razonado en el ADR-002.

---

## Decisiones relacionadas

| Documento | Decisión |
|---|---|
| [ADR-001](adr/ADR-001-backend-gestionado.md) | Usar Supabase gestionado en vez de levantar un backend propio |
| [ADR-002](adr/ADR-002-productos-vendidos.md) | Marcar los productos vendidos en vez de borrarlos |
| [ADR-003](adr/ADR-003-arquitectura-hexagonal.md) | Arquitectura hexagonal: el dominio en el centro |
| [ADR-004](adr/ADR-004-contacto-editable.md) | El contacto de la tienda se edita desde el panel |
| [ADR-005](adr/ADR-005-aviso-agotado.md) | Aviso por correo cuando un producto se agota (productor-consumidor) |
| [ADR-006](adr/ADR-006-robustez.md) | Robustez: peticiones inválidas, abuso (DoS) e integridad de punta a punta |
| [ADR-007](adr/ADR-007-cotizacion-sin-guardar.md) | Cotización para empresas: numerada en la base pero sin guardarse |
| `DECISIONES.md` DT-01 | JavaScript modular sin framework |
| `DECISIONES.md` DT-04 | Lógica pura separada del DOM |
| `DECISIONES.md` DT-07 | Alojar en Vercel y resolver el backend con Supabase |
| `DECISIONES.md` DT-08 | El documento que emite el sistema es la factura del negocio |
| `DECISIONES.md` DT-10 | El correlativo se configura al arrancar y nunca se reutiliza |

## Atributos de calidad que condicionaron el diseño

| Atributo | Por qué importa aquí | Cómo se atiende |
|---|---|---|
| Funcionar con internet inestable | Los compradores entran desde el teléfono, con datos móviles | Sin framework, sin empaquetador, imágenes en WebP, service worker |
| Que el panel no requiera capacitación | Julio puede contratar a alguien y no va a dar un curso | Una sola pantalla con un buscador; las etiquetas usan las mismas palabras que su factura |
| Que los datos privados no se filtren | El catálogo es público, las ventas y los clientes no | RLS en Postgres, no validación en el navegador |
| Poder consultar una factura meses después | La garantía dura 3 meses y el cliente vuelve a reclamar | Los productos vendidos se conservan, no se borran |
| Costo cero de operación | Es una tienda de una persona | Planes gratuitos de Vercel y Supabase |
