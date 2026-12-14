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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argumentos = argumentosCarga(leerEstado(readFileSync(0, 'utf8')));
  const resultado = spawnSync('k6', argumentos, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (resultado.error) {
    console.error('No se encontró k6. Instálalo con: winget install k6 --source winget');
  }
  process.exitCode = resultado.status ?? 1;
}
