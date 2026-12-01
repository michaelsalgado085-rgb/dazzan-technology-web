import { CONFIG } from '../../config.js';

/**
 * Adaptador de salida: el contacto de la tienda (ADR-004). Llama la funcion
 * contacto_publico() de la migracion 009 con la clave publica; el visitante
 * no puede leer la tabla configuracion. Cumple el puerto RepositorioContacto.
 */

export function filaAContacto(fila) {
  return {
    direccion: fila.direccion,
    whatsapp: fila.whatsapp,
    enlaceMapa: fila.enlace_mapa,
    instagram: fila.instagram,
    tiktok: fila.tiktok,
    facebook: fila.facebook
  };
}

export function crearContactoSupabase(obtener = (url, opciones) => fetch(url, opciones), conexion = CONFIG.SUPABASE) {
  return {
    async leer() {
      // GET y no POST: la funcion es stable y asi es una lectura simple.
      const respuesta = await obtener(`${conexion.URL}/rest/v1/rpc/contacto_publico`, {
        headers: { apikey: conexion.CLAVE_PUBLICA }
      });
      if (!respuesta.ok) {
        throw new Error(`Supabase respondio ${respuesta.status}`);
      }
      const fila = await respuesta.json();
      if (!fila) {
        throw new Error('Faltan los datos del negocio');
      }
      return filaAContacto(fila);
    }
  };
}
