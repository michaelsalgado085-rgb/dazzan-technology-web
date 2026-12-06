import { CONFIG } from '../../config.js';

/**
 * Adaptador de salida: los avisos que no se pudieron enviar (RN-45, DLQ). Con
 * el token del administrador, RLS deja leerlos y marcarlos revisados.
 * Cumple el puerto RepositorioAvisos.
 */
export function crearAvisosSupabase(token, obtener = (url, opciones) => fetch(url, opciones), conexion = CONFIG.SUPABASE) {
  const tabla = `${conexion.URL}/rest/v1/avisos`;
  const cabeceras = { apikey: conexion.CLAVE_PUBLICA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const pedir = async (url, opciones = {}) => {
    const respuesta = await obtener(url, { headers: cabeceras, ...opciones });
    if (!respuesta.ok) {
      throw new Error(`Supabase respondio ${respuesta.status}`);
    }
    return respuesta;
  };
  return {
    async fallidos() {
      const respuesta = await pedir(`${tabla}?estado=eq.fallido&select=id,producto&order=creado_en`);
      return (await respuesta.json()).map(({ id, producto }) => ({ id, producto }));
    },
    async revisar(id) {
      await pedir(`${tabla}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: 'revisado' })
      });
    }
  };
}
