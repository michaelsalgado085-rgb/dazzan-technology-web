import { CONFIG } from '../assets/js/config.js';

/**
 * Logica del healthcheck (aplico M7: el healthcheck revisa las dependencias).
 * El guion bajo hace que Vercel no la publique como otra ruta de la API.
 * Recibe la red y el reloj para poder probarla sin internet.
 */

function detalleDelFallo(error, limite) {
  return error?.name === 'TimeoutError' ? `sin respuesta en ${limite} ms` : 'sin conexion';
}

/**
 * Una consulta barata a la base: una categoria, con la clave publica. Si
 * contesta, la base esta viva y RLS deja leer lo publico, igual que la tienda.
 * @returns {Promise<{ estado: 'ok' | 'caida', latencia_ms: number, detalle?: string }>}
 */
export async function revisarBaseDeDatos({
  obtener = (url, opciones) => fetch(url, opciones),
  conexion = CONFIG.SUPABASE,
  ahora = () => Date.now(),
  limite = CONFIG.SALUD.LIMITE_MS
} = {}) {
  const inicio = ahora();
  try {
    const respuesta = await obtener(`${conexion.URL}/rest/v1/categorias?select=id&limit=1`, {
      headers: { apikey: conexion.CLAVE_PUBLICA },
      signal: AbortSignal.timeout(limite)
    });
    const latencia = ahora() - inicio;
    return respuesta.ok
      ? { estado: 'ok', latencia_ms: latencia }
      : { estado: 'caida', latencia_ms: latencia, detalle: `Supabase respondio ${respuesta.status}` };
  } catch (error) {
    return { estado: 'caida', latencia_ms: ahora() - inicio, detalle: detalleDelFallo(error, limite) };
  }
}

/**
 * Reusa la ultima revision mientras este vigente (aplico M7: cache antes que
 * escalar). Guarda la promesa y no el resultado: si llegan muchas visitas a la
 * vez antes de que la base conteste, todas esperan la misma consulta.
 * @param {() => Promise<object>} revisar
 */
export function conCache(revisar, { vigenciaMs = CONFIG.SALUD.CACHE_MS, ahora = () => Date.now() } = {}) {
  let promesa = null;
  let vence = 0;
  return () => {
    if (promesa === null || ahora() >= vence) {
      vence = ahora() + vigenciaMs;
      promesa = revisar();
    }
    return promesa;
  };
}

/**
 * 200 si todo funciona; 503 (Service Unavailable) si la base no responde:
 * sin ella la tienda no muestra productos ni se puede facturar, asi que el
 * servicio no esta sano aunque el sitio cargue.
 * @param {object} baseDeDatos lo que devolvio revisarBaseDeDatos
 * @param {object} servicio nombre, version, entorno, commit y hora
 */
export function respuestaDeSalud(baseDeDatos, servicio) {
  const sano = baseDeDatos.estado === 'ok';
  return {
    codigo: sano ? 200 : 503,
    cuerpo: { estado: sano ? 'ok' : 'degradado', ...servicio, dependencias: { base_de_datos: baseDeDatos } }
  };
}
