# Base de datos

Esquema de Supabase (Postgres). Las decisiones están en
`docs/adr/ADR-001-backend-gestionado.md`, DT-12 y DT-13.

## Carpetas

| Carpeta o archivo | Qué tiene | Dónde se ejecuta |
|---|---|---|
| `migraciones/` | Tablas, permisos, funciones y datos iniciales, numerados en orden | En Supabase |
| `instalacion-completa.sql` | Todas las migraciones juntas, en orden. **Generado**: no se edita a mano | En Supabase, para armar la base desde cero |
| `semillas/` | Datos que no pueden ir en el repositorio tal cual (el administrador) | En Supabase, después de instalar |
| `semillas/prueba.sql` | Cuenta del profesor y 13 productos de ejemplo. Se niega a correr si la base tiene usuarios reales | Solo en el ambiente Docker (`npm run docker:subir`) |
| `config.jsonc` | Configuración del Supabase CLI para el ambiente Docker | En la computadora de quien prueba |
| `scripts/` | Utilidades de solo lectura: exportar el esquema a `docs/db-export.json` y listar las fotos sueltas | En Supabase, cuando haga falta |
| `pruebas/` | Pruebas de las reglas, de RLS y de la instalación | Solo en CI, contra un Postgres vacío |

`pruebas/000_simulacion_supabase.sql` imita los roles y `auth.uid()` de
Supabase. **Nunca** se ejecuta en Supabase.

## Todas las migraciones son idempotentes

Cada archivo se puede correr más de una vez sin error y sin duplicar datos:
`create table if not exists`, `create or replace function`, `drop policy if
exists` antes de crearla, y semillas que solo insertan lo que falta. CI lo
comprueba instalando la base dos veces seguidas en una base vacía.

Se corren **siempre todas y en orden**: algunas funciones de una migración
las reemplaza otra posterior (la 007 reemplaza `emitir_factura` de la 003).

## Armar la base desde cero (al clonar el repositorio)

1. Crear un proyecto en Supabase.
2. **SQL Editor** → **New query** → pegar todo `supabase/instalacion-completa.sql`
   → **Run**.
3. **Authentication** → **Users** → **Add user** → **Create new user**: el
   correo y la contraseña del administrador se escriben ahí, nunca en el
   repositorio.
4. Abrir `supabase/semillas/administrador.sql`, cambiar
   `CORREO_DEL_ADMINISTRADOR` por ese correo **sin guardar el cambio en Git**,
   pegarlo en el SQL Editor y **Run**. Debe devolver una fila con el rol
   `administrador`.
5. Poner la URL del proyecto y su llave pública en `assets/js/config.js`
   (`CONFIG.SUPABASE`).

## Agregar una migración nueva

1. Crear `migraciones/NNN_nombre.sql` con el número siguiente. Debe ser
   idempotente.
2. Correr `npm run db:instalacion` para regenerar `instalacion-completa.sql`.
   Si se olvida, una prueba falla en CI.
3. Aplicarla en Supabase (pegar solo el archivo nuevo, o la instalación
   completa: da lo mismo).
4. Regenerar `docs/db-export.json` con `scripts/exportar-esquema.sql`.
