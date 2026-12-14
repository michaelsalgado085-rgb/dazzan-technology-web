# Operación: deploy, smoke test y rollback

Cómo llega un cambio a producción, cómo se comprueba que quedó bien y qué
hacer si no (módulo 8). Para la arquitectura ver `docs/arquitectura.md`; para
abuso y caídas, `docs/adr/ADR-006-robustez.md`.

## El camino de un cambio

| Paso | Qué pasa | Quién lo hace |
|---|---|---|
| 1. Rama corta y PR a `main` | Cada cambio entra por PR (principio 8) | Yo |
| 2. CI (`.github/workflows/ci.yml`) | Auditoría de dependencias, ESLint, pruebas unitarias, migraciones y pruebas SQL en un Postgres limpio, instalación desde cero dos veces | GitHub Actions |
| 3. Preview | Vercel publica el PR en una URL propia para revisarlo | Vercel |
| 4. Merge | Solo si el CI está en verde: la regla de `main` lo exige (PR obligatorio, los dos checks requeridos, sin force push ni borrar la rama) | Yo: es el botón manual de la entrega continua |
| 5. Deploy a producción | Vercel publica `main` solo, sin copiar archivos a mano | Vercel |
| 6. Smoke test (`.github/workflows/smoke.yml`) | Vercel avisa a GitHub con el evento `vercel.deployment.success` (en Vercel → Settings → Git, **`repository_dispatch` Events** encendido). La tienda carga, `/api/health` responde `ok` con el commit recién publicado y `/admin` sin sesión manda al login. También se corre a mano: Actions → Smoke test → **Run workflow** | GitHub Actions |

Si una migración viene en el PR, se aplica en el SQL Editor de Supabase
**antes** del merge, porque el código nuevo la necesita (ver
`supabase/README.md`). Las migraciones son idempotentes: correrlas de nuevo no
rompe nada.

### Lista al agregar una migración

Lo que se actualiza a mano y lo que se actualiza solo:

1. `supabase/migraciones/NNN_*.sql`, idempotente, con su prueba en
   `supabase/pruebas/`.
2. `npm run db:instalacion` regenera `supabase/instalacion-completa.sql`. Si
   se olvida, una prueba falla en CI. El ambiente Docker se arma con ese
   archivo, así que recibe la migración solo con `npm run docker:reiniciar-datos`.
3. Si la tabla nueva necesita datos para probar en Docker, se agregan en
   `supabase/semillas/prueba.sql`.
4. Después de aplicarla en Supabase: correr `supabase/scripts/exportar-esquema.sql`
   y guardar el resultado en `docs/db-export.json`.

## Si el smoke test falla: rollback primero, arreglo después

GitHub manda un correo con la corrida en rojo. En ese orden:

1. **Volver a la versión anterior (un clic).** Vercel → proyecto → Deployments
   → el deploy de producción anterior, el que funcionaba → menú `⋯` →
   **Instant Rollback**. En segundos la tienda vuelve a servir esa versión.
2. **Comprobar:** abrir `https://dazzan-technology-web.vercel.app/api/health`
   y ver `"estado":"ok"` con el commit anterior.
3. **Arreglar con calma:** `git revert` del merge en una rama nueva, o el
   arreglo, por PR como cualquier cambio.
4. **Volver a publicar automáticamente.** Después de un Instant Rollback,
   Vercel deja de publicar solo los merges siguientes hasta que se desbloquea:
   en Deployments, sobre el deploy bueno nuevo, `⋯` → **Promote to
   Production** (o "Undo Rollback").

### La base de datos no tiene rollback de un clic

El plan gratis de Supabase no incluye copias automáticas que se puedan
restaurar. Por eso:

- Las migraciones solo van hacia adelante. Una migración con error se corrige
  con **otra migración nueva**, nunca editando la que ya se aplicó.
- Antes de una migración que borre o cambie datos existentes, se exporta la
  tabla afectada desde Supabase → Table Editor → **Export to CSV**.
- Las migraciones que solo agregan (tablas, columnas, funciones) no necesitan
  copia: el código anterior las ignora, así que el rollback del sitio sigue
  funcionando.

## Feature flags: desplegar no es liberar

`CONFIG.FUNCIONES` en `assets/js/config.js` decide qué funciones nuevas ve
Julio en el panel. Una función entra a producción **apagada**: el código está
publicado y probado, pero el botón no aparece. Para que Julio la pruebe antes,
se abre por su dirección (por ejemplo `/admin/cotizacion`). Cuando la aprueba,
un PR de una línea la cambia a `true`; para apagarla de nuevo, otro PR o el
rollback de Vercel.

| Flag | Qué controla | Estado |
|---|---|---|
| `COTIZACION_EMPRESA` | El enlace "Cotización para empresas" en el panel (RF-39) | Encendido el 14 de diciembre de 2026 por decisión de Michael, sin esperar la prueba de Julio por el plazo del curso; lo que Julio pida entra como cambios normales |

Un flag que ya se encendió y quedó así se borra en el siguiente cambio de esa
pantalla: no se reciclan flags viejos (lección de Knight Capital, módulo 8).

## Logs

Las funciones de `api/` escriben una línea JSON por petición
(`api/_registro.js`): `momento`, `nivel` (info, aviso o error según el código
HTTP), `evento`, `ruta`, `estado`, `duracion_ms`, el `id` que Vercel le pone a
la petición y, en los avisos, los conteos de la corrida. Solo valores simples
y textos recortados a 200 caracteres: nunca correos, llaves ni datos de
clientes. Se ven en Vercel → proyecto → **Logs**, y se filtran por nivel o por
evento.

## Qué corre y qué no (proporción para un proyecto de este tamaño)

| Práctica del módulo 8 | Estado |
|---|---|
| CI en máquina limpia en cada PR y push a `main` | Sí |
| `main` protegida con checks requeridos | Sí |
| Deploy automatizado desde `main` | Sí (Vercel) |
| Secretos solo en Vercel y GitHub | Sí |
| Smoke test después del deploy | Sí (`smoke.yml`) |
| Rollback documentado | Sí (esta página) |
| Auditoría de dependencias | Sí (`npm audit --audit-level=high` en CI) |
| Feature flag | Sí, para la cotización para empresas (ver "Feature flags") |
| Logs estructurados en JSON | Sí, en `api/` (ver "Logs") |
| Alerta si la página se cae | Sí: UptimeRobot (plan gratis) revisa `/api/health` cada 5 minutos y avisa por correo si no responde 200; como `/api/health` consulta la base, también avisa si se cae Supabase |
| Métricas por endpoint y dashboards | No. Los logs ya traen duración y código por petición; con más tráfico se agregarían |
| Alerta de presupuesto | No hace falta: planes gratis sin tarjeta, que se cortan en el límite en vez de cobrar (DEFENSA, "Límites y costos") |
| Canary | No. Con un solo local y poco tráfico no hay a quién comparar; con más tráfico se agregaría junto con métricas por endpoint |
| Staging completo | No. Cumplen ese papel el preview de cada PR y el ambiente Docker local |
| E2E automáticos | No. Las pruebas en navegador se hacen a mano antes de cada PR; se automatizarían si hubiera más personas cambiando el código |
| Despliegue continuo sin botón manual | No, a propósito: el merge es el botón |
