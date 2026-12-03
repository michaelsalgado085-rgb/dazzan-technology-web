import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Junta todas las migraciones, en orden, en supabase/instalacion-completa.sql.
 * Asi quien clona el repositorio arma la base completa pegando un solo
 * archivo en el SQL Editor de Supabase. Se corre con: npm run db:instalacion
 */

export const CARPETA_MIGRACIONES = 'supabase/migraciones';
export const ARCHIVO_INSTALACION = 'supabase/instalacion-completa.sql';

const ENCABEZADO = `-- Instalacion completa de la base de Dazzan Technology.
-- ARCHIVO GENERADO por scripts/armar-instalacion.js: no editarlo a mano.
-- Cada migracion es idempotente, asi que este archivo se puede correr en una
-- base vacia o en una que ya tenga parte del esquema, y las veces que haga
-- falta. Despues: supabase/semillas/administrador.sql.
`;

/** Solo los archivos NNN_nombre.sql, ordenados por su numero. */
export function migracionesEnOrden(nombres) {
  return nombres.filter((nombre) => /^\d{3}_.+\.sql$/.test(nombre)).sort();
}

/**
 * @param {{ nombre: string, contenido: string }[]} migraciones ya en orden
 * @returns {string} el SQL completo
 */
export function armarInstalacion(migraciones) {
  // Windows puede traer los archivos con \r\n: se normalizan para que el
  // resultado sea el mismo en cualquier computadora.
  const partes = migraciones.map(
    ({ nombre, contenido }) => `-- ===== ${nombre} =====\n${contenido.replace(/\r\n/g, '\n').trimEnd()}\n`
  );
  return `${ENCABEZADO}\n${partes.join('\n')}`;
}

export function leerMigraciones(carpeta = CARPETA_MIGRACIONES) {
  return migracionesEnOrden(readdirSync(carpeta)).map((nombre) => ({
    nombre,
    contenido: readFileSync(`${carpeta}/${nombre}`, 'utf8')
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(ARCHIVO_INSTALACION, armarInstalacion(leerMigraciones()));
  console.log(`Listo: ${ARCHIVO_INSTALACION}`);
}
