import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Ambiente de prueba en Docker: escribe docker/entorno-local.js, la version de
 * assets/js/entorno.js que apunta al Supabase local. Lee por la entrada
 * estandar lo que imprime `supabase status -o json`, porque la URL y la clave
 * las decide el CLI y pueden cambiar entre versiones. Lo usa: npm run docker:subir
 */

export const ARCHIVO_ENTORNO_LOCAL = 'docker/entorno-local.js';

// El CLI puede imprimir avisos antes o despues del JSON: se toma solo el objeto.
export function leerEstado(texto = '') {
  const inicio = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (inicio < 0 || fin < inicio) {
    throw new Error('No llegó el estado de Supabase. ¿Está corriendo? Pruebe: npx supabase start');
  }
  return JSON.parse(texto.slice(inicio, fin + 1));
}

/**
 * La clave publicable es la de las versiones nuevas del CLI; la anon, la de
 * las anteriores. Las dos sirven igual para el navegador.
 */
export function contenidoEntornoLocal(estado) {
  const url = estado.API_URL;
  const clave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  if (!url || !clave) {
    throw new Error('El estado de Supabase no trae API_URL y una clave pública.');
  }
  return `// GENERADO por scripts/entorno-docker.js para el ambiente de prueba.
// No se sube al repositorio: apunta al Supabase local de esta computadora.
export const ENTORNO = Object.freeze({
  SUPABASE_URL: ${JSON.stringify(url)},
  SUPABASE_CLAVE_PUBLICA: ${JSON.stringify(clave)}
});
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const estado = leerEstado(readFileSync(0, 'utf8'));
  writeFileSync(ARCHIVO_ENTORNO_LOCAL, contenidoEntornoLocal(estado));
  console.log(`Listo: ${ARCHIVO_ENTORNO_LOCAL} apunta a ${estado.API_URL}`);
}
