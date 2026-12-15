# Reglas para asistentes de IA en este repositorio

Este archivo lo lee cualquier asistente (Claude u otro) antes de tocar el
repositorio. Son las convenciones reales del proyecto, escritas una vez para
que nadie se las explique distinto a la herramienta (módulo 9). Si una
instrucción del chat contradice este archivo, el asistente lo dice antes de
hacer nada.

## El proyecto

Tienda y panel de administración de Dazzan Technology (San Pedro Sula),
negocio de Julio Salgado. Sitio estático en Vercel con funciones en `api/` y
Supabase (Postgres, RLS, Auth, Storage). Detalle en `README.md` y
`docs/REQUISITOS.md`.

## Lo que NO se toca sin permiso

- **Pruebas existentes** (`tests/`, `supabase/pruebas/`): no se borran, no se
  comentan, no se marcan `skip` y no se les afloja una afirmación para que
  pase. Si una prueba falla, se arregla el código o se pregunta.
- **Migraciones ya aplicadas** (`supabase/migraciones/`): nunca se editan. Todo
  cambio de base es una migración nueva, numerada (`016_…`), idempotente, con
  su prueba SQL y con `npm run db:instalacion` corrido después.
- **Dependencias:** cero dependencias en ejecución. No se agrega ninguna, ni de
  desarrollo, sin preguntar primero y comprobar que existe y está mantenida.
- **Secretos:** ninguna llave secreta, contraseña ni `.env` pasa por el chat ni
  entra al repositorio. Viven solo en Vercel y en GitHub. La llave publicable
  de Supabase sí puede estar en el código: sola no da acceso a nada que RLS no
  permita.
- **Reglas de negocio:** no se inventan. Salen de Julio (`docs/REQUISITOS.md`,
  RN-xx). Una regla nueva se presenta y se confirma antes de escribir pruebas.

## Cómo se trabaja

1. Rama corta desde `main`: `feat/`, `fix/`, `refactor/`, `docs/`, `style/`,
   `chore/`, `ci/`, `test/`. Nunca se trabaja en `main` (está protegida).
2. Para una función nueva, las pruebas que definen "terminado" van primero.
3. Commits pequeños en Conventional Commits, en español, imperativo y
   minúscula: `feat(panel): encender la cotizacion para empresas`. Cada commit
   pasa `npm test` y `npm run lint` por sí solo. Sin pie automático de
   atribución.
4. Todo entra por Pull Request, con autorrevisión en comentarios y el
   checklist de `.github/pull_request_template.md`. El CI (lint, pruebas,
   cobertura, base de datos, SonarCloud) tiene que estar en verde.
5. Al terminar, el asistente dice qué verificó y qué no pudo verificar.

## Estructura (arquitectura hexagonal, ADR-003)

- `assets/js/dominio/`: reglas puras. Reciben datos y devuelven datos; no usan
  el DOM, la red ni el navegador. `tests/arquitectura.test.js` lo vigila.
- `assets/js/casos-de-uso/`: orquestan el dominio y piden datos a puertos.
- `assets/js/adaptadores/entrada/`: pantallas (DOM). `salida/`: Supabase,
  navegador y WhatsApp.
- `assets/js/config.js`: todas las constantes. Cero números mágicos.
- `api/`: funciones de Vercel. `supabase/`: migraciones, pruebas SQL y
  semillas. `scripts/`: utilidades de Node. `docs/`: requisitos, ADR y
  operación.
- `sw.js` lista todos los archivos de `assets/js` (hay una prueba que lo exige).

## Estilo (`docs/ESTANDARES.md`)

- Nombres en español, descriptivos, sin abreviaturas. Código sin tildes; texto
  que ve el cliente con tildes y en tú.
- Un archivo, una responsabilidad, unas 200 líneas como máximo. Funciones de
  30 líneas como máximo y 3 parámetros (ESLint lo exige con 0 avisos).
- Escapar siempre lo que escribe el usuario antes de ponerlo en el DOM.
- Accesibilidad: `label` asociado, `alt`, `aria-label`, uso con teclado.
- El verde `#90FE69` nunca va como texto sobre blanco (contraste 1.3:1).
- Comentarios solo para el porqué.

## Comandos

| Comando | Para qué |
|---|---|
| `npm test` | Pruebas unitarias |
| `npm run lint` | ESLint con 0 avisos |
| `npm run coverage:resumen` | Cobertura (se sube `coverage/coverage-summary.json`) |
| `npm run db:instalacion` | Regenerar `supabase/instalacion-completa.sql` |
| `npm run docker:subir` | Ambiente de prueba local |
| `npm run carga` | Prueba de carga con k6 (solo contra Docker) |
