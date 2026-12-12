import { CONFIG } from '../../config.js';

/**
 * Adaptador de salida de la cotizacion para empresas (RF-39): pide a la base
 * el siguiente numero con la funcion tomar_numero_cotizacion (migracion 015).
 * Las cotizaciones no se guardan (ADR-007): esto es lo unico que toca la base.
 */

// 42501 o 401: la sesion no es de administrador o ya vencio.
function errorDeNumero(status, cuerpo) {
  if (cuerpo.code === '42501' || status === 401) {
    return Object.assign(new Error('Tu sesión no tiene permiso para cotizar. Vuelve a iniciar sesión.'), { codigo: 'sesion' });
  }
  return Object.assign(new Error('No se pudo obtener el número de la cotización. Revisa tu conexión e intenta de nuevo.'), { codigo: 'red' });
}

async function leerCuerpo(respuesta) {
  try {
    return await respuesta.json();
  } catch {
    return {};
  }
}

export function crearCotizacionesSupabase(token, obtener = (url, opciones) => fetch(url, opciones), conexion = CONFIG.SUPABASE) {
  return {
    async tomarNumero() {
      const respuesta = await obtener(`${conexion.URL}/rest/v1/rpc/tomar_numero_cotizacion`, {
        method: 'POST',
        headers: { apikey: conexion.CLAVE_PUBLICA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}'
      });
      const cuerpo = await leerCuerpo(respuesta);
      if (!respuesta.ok || !Number.isInteger(cuerpo)) {
        throw errorDeNumero(respuesta.status, cuerpo);
      }
      return cuerpo;
    }
  };
}
