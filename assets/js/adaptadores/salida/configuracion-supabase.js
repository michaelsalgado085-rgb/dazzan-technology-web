import { CONFIG } from '../../config.js';

/**
 * Adaptador de salida: los datos del negocio que salen en la factura (tabla
 * configuracion, una sola fila). Solo el administrador la puede leer (RLS).
 */

export function filaANegocio(fila) {
  return {
    razonSocial: fila.razon_social,
    nombreComercial: fila.nombre_comercial,
    rtn: fila.rtn ?? '',
    direccion: fila.direccion,
    telefono: fila.telefono,
    instagram: fila.instagram ?? '',
    // Migracion 008: va al pie de la factura.
    correo: fila.correo ?? ''
  };
}

export function crearConfiguracionSupabase(
  token,
  obtener = (url, opciones) => fetch(url, opciones),
  conexion = CONFIG.SUPABASE
) {
  return {
    async leer() {
      const respuesta = await obtener(`${conexion.URL}/rest/v1/configuracion?select=*`, {
        headers: { apikey: conexion.CLAVE_PUBLICA, Authorization: `Bearer ${token}` }
      });
      if (!respuesta.ok) {
        throw Object.assign(new Error(`Supabase respondio ${respuesta.status}`), { codigo: 'red' });
      }
      const [fila] = await respuesta.json();
      if (!fila) {
        throw Object.assign(new Error('Faltan los datos del negocio.'), { codigo: 'sin-configuracion' });
      }
      return filaANegocio(fila);
    }
  };
}
