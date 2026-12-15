import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leerEstado } from './entorno-docker.js';

/**
 * Lanza la prueba de carga (pruebas-carga/tienda.js) contra el Supabase de
 * Docker. Lee por la entrada estandar lo que imprime `supabase status -o json`
 * para no escribir la URL ni la clave a mano. Lo usa: npm run carga
 */

export const SCRIPT_CARGA = 'pruebas-carga/tienda.js';

// Solo se aceptan direcciones locales: la prueba nunca debe pegarle a la base de Julio.
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;

/** Los argumentos de `k6 run` con la conexion del Supabase local. */
export function argumentosCarga(estado) {
  const url = estado.API_URL;
  const clave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  if (!LOCAL.test(url ?? '')) {
    throw new Error(`La prueba de carga solo corre contra Docker (localhost); llegó: ${url}`);
  }
  if (!clave) {
    throw new Error('El estado de Supabase no trae una clave pública.');
  }
  return ['run', '--no-usage-report', '-e', `SUPABASE_URL=${url}`, '-e', `SUPABASE_CLAVE=${clave}`, SCRIPT_CARGA];
}

/**
 * Corre k6 y devuelve su codigo de salida: 0 si se cumplieron las metas.
 * @param {string} texto lo que imprimio `supabase status -o json`
 * @param {Function} ejecutar spawnSync; las pruebas pasan uno falso
 */
export function correrCarga(texto, ejecutar = spawnSync) {
  // Sin shell: k6 es un .exe, y con shell Node no escapa los argumentos (DEP0190).
  const resultado = ejecutar('k6', argumentosCarga(leerEstado(texto)), { stdio: 'inherit' });
  if (resultado.error) {
    console.error('No se encontró k6. Instálalo con: winget install k6 --source winget');
  }
  return resultado.status ?? 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = correrCarga(readFileSync(0, 'utf8'));
}
