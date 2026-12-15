# Dazzan Technology — Sitio Web

[![CI](https://github.com/michaelsalgado085-rgb/dazzan-technology-web/actions/workflows/ci.yml/badge.svg)](https://github.com/michaelsalgado085-rgb/dazzan-technology-web/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-00275B.svg)](LICENSE)

Catálogo web para **Dazzan Technology**, tienda de laptops y computadoras de
escritorio usadas con garantía, además de teclados, mouse y auriculares nuevos,
ubicada en San Pedro Sula, Honduras.

> **Código de verificación del curso:** `LEARN-CAP-F805AE8B`

---

## El problema

El negocio capta clientes con publicidad pagada en TikTok, Instagram y Facebook.
La gente escribe por mensaje directo y casi siempre pregunta lo mismo: cuánto
cuesta, si todavía hay y qué especificaciones trae. El dueño responde una por
una, y cada modelo nuevo exige diseñar una imagen publicitaria aparte que queda
desactualizada apenas cambia el precio.

## La solución

Un enlace único para las tres biografías de redes, donde el cliente consulta
precio, disponibilidad, especificaciones y garantía por su cuenta, arma una
lista y la envía por WhatsApp con el mensaje ya redactado.

---

## Stack

| Capa | Tecnología |
|---|---|
| Marcado | HTML5 semántico |
| Estilos | CSS3 con custom properties, sin frameworks |
| Lógica | JavaScript ES6 modular, sin dependencias en ejecución |
| Pruebas | Vitest |
| Análisis estático | ESLint |
| Integración continua | GitHub Actions |

El sitio se sirve sin paso de compilación. Node.js se usa únicamente para
ejecutar pruebas y análisis estático en desarrollo.

---

## Estructura

Arquitectura hexagonal (ADR-003): las reglas del negocio no saben que existe
el navegador ni Supabase.

```
dazzan-technology-web/
├─ index.html, login.html, admin.html, admin/   Tienda y panel
├─ assets/
│  ├─ css/                     Estilos por pantalla
│  └─ js/
│     ├─ config.js             Constantes del sistema
│     ├─ dominio/              Reglas puras: inventario, factura, cotización
│     ├─ casos-de-uso/         Orquestan el dominio con los puertos
│     └─ adaptadores/
│        ├─ entrada/           Pantallas (DOM)
│        └─ salida/            Supabase, navegador y WhatsApp
├─ api/                        Funciones de Vercel: health y avisos
├─ supabase/                   Migraciones, pruebas SQL y semillas
├─ pruebas-carga/              Prueba de carga con k6
├─ scripts/                    Utilidades de Node
├─ tests/                      Pruebas unitarias (Vitest)
├─ docs/                       Requisitos, ADR, operación y bitácora de IA
├─ sw.js, manifest.webmanifest PWA
├─ CLAUDE.md                   Reglas para asistentes de IA
└─ .github/                    CI, smoke test y plantilla de PR
```

## Ejecución local

```bash
git clone https://github.com/michaelsalgado085-rgb/dazzan-technology-web.git
cd dazzan-technology-web
npm install
```

Para ver el sitio: abrir la carpeta en Visual Studio Code, instalar la extensión
**Live Server** y hacer clic derecho sobre `index.html` → *Open with Live Server*.

## Ambiente de prueba en Docker

Levanta todo el proyecto en la propia computadora, con una base de prueba que
no toca la base real: la tienda, el panel, el login, las fotos y Studio para
ver las tablas.

Requisitos: [Docker Desktop](https://www.docker.com/products/docker-desktop/)
abierto y Node.js 20 o más.

```bash
git clone https://github.com/michaelsalgado085-rgb/dazzan-technology-web.git
cd dazzan-technology-web
npm install
npm run docker:subir
```

La primera vez descarga las imágenes de Supabase (unos minutos). Después:

| Qué | Dónde |
|---|---|
| Tienda | http://localhost:8080 |
| Panel | http://localhost:8080/login |
| Tablas (Supabase Studio) | http://localhost:44323 |

**Cuenta de prueba del panel:** `profesor@dazzan.local`, contraseña
`Dazzan2026`. Solo existe en esta base local: en la tienda real no sirve. La
crea `supabase/semillas/prueba.sql` junto con 13 productos de ejemplo; la
factura impresa dice "PRUEBA".

| Comando | Qué hace |
|---|---|
| `npm run docker:subir` | Levanta Supabase local y la tienda |
| `npm run docker:reiniciar-datos` | Borra los datos de prueba y los vuelve a cargar |
| `npm run docker:bajar` | Apaga todo (los datos se conservan) |

Lo que no corre en el ambiente local: el envío de correos de aviso (necesita
Resend; el aviso sí se crea y se ve en el panel), `/api/health` (función de
Vercel) y el modo sin conexión de la tienda (el service worker solo guarda el
catálogo de la base real).

### Prueba de carga (k6)

Con el ambiente de Docker encendido, estresa la tienda y la base local, nunca
la de Julio: `scripts/carga.js` se niega a correr si la base no es `localhost`.
Requiere [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/)
(en Windows: `winget install k6 --source winget`).

```bash
npm run carga
```

Dos escenarios a la vez durante 2 minutos (`pruebas-carga/tienda.js`): hasta
100 visitantes que abren la tienda y piden el catálogo, y 10 intrusos sin
sesión que intentan crear productos, emitir facturas y gastar números de
cotización. Pasa si el 95 % de las respuestas de los visitantes tarda menos de
500 ms, menos del 1 % falla y el 100 % de los intentos de los intrusos se
rechaza. Los resultados están en `docs/adr/ADR-006-robustez.md`.

## Pruebas

```bash
npm test          # ejecuta la suite una vez
npm run test:watch # re-ejecuta al guardar
npm run coverage  # reporte de cobertura
npm run lint      # análisis estático
```

**Cobertura.** `npm run coverage` mide el código con lógica: `dominio/`,
`casos-de-uso/`, `adaptadores/salida/`, `api/` y `scripts/`. La capa
`adaptadores/entrada/` queda fuera a propósito: solo conecta botones y
pantallas con esa lógica (la arquitectura hexagonal lo exige y
`tests/arquitectura.test.js` lo vigila), y se prueba en el navegador. Con ese
alcance la cobertura de líneas supera el 95%; contando también la capa de
entrada, ronda el 56%. El CI falla si baja del 60% (`vitest.config.js`).
SonarCloud usa el mismo reporte y el mismo alcance
(`sonar-project.properties`), así que da el mismo número.
`coverage/coverage-summary.json`, el resumen que lee el entregable 12, solo
se actualiza a propósito con `npm run coverage:resumen`, cuando cambia el
número: guarda las rutas de la computadora donde se genera.

## Pipeline y operación

En cada pull request y en cada push a `main`, `.github/workflows/ci.yml` corre
en una máquina limpia:

1. `npm audit --audit-level=high`: dependencias sin vulnerabilidades altas.
2. `npm run lint` y `npm test`.
3. Las migraciones y las pruebas SQL en un Postgres vacío, y la instalación
   completa desde cero dos veces (idempotencia).

`main` solo acepta cambios por PR con esos checks en verde. Al mergear, Vercel
publica producción solo y `.github/workflows/smoke.yml` comprueba que la
tienda carga, que `/api/health` responde con el commit nuevo y que el panel
sigue protegido. Si falla: rollback de un clic en Vercel, explicado en
[docs/OPERACION.md](docs/OPERACION.md), junto con lo que no se implementó y
por qué.

---

## Identidad visual

Colores tomados del logo y de la plantilla de anuncios del negocio:

| Token | Hex | Uso |
|---|---|---|
| `--carbon` | `#141823` | Encabezado, pie, superficies oscuras |
| `--verde` | `#90FE69` | Acento sobre fondo oscuro y etiquetas de estado |
| `--verde-oscuro` | `#65AB4E` | Verde sobre fondo claro |
| `--azul` | `#00275B` | Precios, botones, enlaces |
| `--fondo` | `#FFFFFF` | Superficie principal |

`--verde` no alcanza el contraste mínimo sobre blanco y nunca se usa como texto
sobre fondo claro.

---

## Uso de IA en el proyecto

Se usó **Claude, de Anthropic**, para escribir buena parte del código, las
pruebas y la documentación. Está declarado así:

- `CLAUDE.md`: las reglas que cualquier asistente sigue en este repositorio
  (qué no toca, cómo hace commits, qué no agrega sin preguntar).
- Cada Pull Request dice qué escribió la IA y pasa por el checklist de
  `.github/pull_request_template.md` antes del merge.
- `docs/BITACORA-IA.md`: cada vez que corregí o rechacé lo que propuso la IA,
  con el commit y el principio que lo justifica.
- Los secretos nunca pasaron por la IA: viven solo en Vercel y GitHub.

El producto no llama a ningún modelo de IA, así que no aplican evals ni
control de costo de tokens. Si algún día se agrega (por ejemplo, un asistente
que redacte la descripción de un producto a partir de sus especificaciones),
usaría un modelo pequeño con 10 a 15 casos de prueba de entrada y salida
esperada y un límite de gasto mensual. Subagentes, skills propios y servidores
MCP no se justifican para un proyecto de este tamaño.

## Documentación

- [Presentación del producto](https://dazzan-technology-web.vercel.app/presentacion) (`presentacion.html`, un solo archivo autocontenido)
- [Requisitos](docs/REQUISITOS.md) — alcance, reglas de negocio y modelo de datos
- [Estándares de código](docs/ESTANDARES.md)
- [Decisiones técnicas](docs/DECISIONES.md)
- [Operación: deploy, smoke test y rollback](docs/OPERACION.md)
- [Guía de contribución](CONTRIBUTING.md)
- [Reglas para asistentes de IA](CLAUDE.md) y [bitácora de IA](docs/BITACORA-IA.md)

## Cliente

Julio Alezandro Salgado Leiva — Dazzan Technology
Barrio Guadalupe, 19 calle, a media cuadra de Av. Junior, local A. San Pedro Sula.
WhatsApp: +504 3180-7243

## Licencia

MIT. Ver [LICENSE](LICENSE).
