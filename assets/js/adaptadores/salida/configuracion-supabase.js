import { CONFIG } from '../../config.js';

/**
 * Adaptador de salida: los datos del negocio que salen en la factura (tabla
 * configuracion, una sola fila). Solo el administrador la puede leer y
 * cambiar (RLS). Cumple el puerto RepositorioNegocio de RF-30.
 */

// Nombre en la pantalla -> columna en la base.
const COLUMNAS = Object.freeze({
  razonSocial: 'razon_social',
  nombreComercial: 'nombre_comercial',
  rtn: 'rtn',
  direccion: 'direccion',
  telefono: 'telefono',
  instagram: 'instagram',
  correo: 'correo',
  whatsapp: 'whatsapp',
  enlaceMapa: 'enlace_mapa',
  tiktok: 'tiktok',
  facebook: 'facebook',
  proximaFactura: 'proxima_factura',
  proximaCotizacion: 'proxima_cotizacion'
});
// Los opcionales vacios se guardan como null, igual que los dejo la migracion.
const OPCIONALES = Object.freeze(['rtn', 'instagram', 'correo', 'tiktok', 'facebook']);

export function filaANegocio(fila) {
  return {
    razonSocial: fila.razon_social,
    nombreComercial: fila.nombre_comercial,
    rtn: fila.rtn ?? '',
    direccion: fila.direccion,
    telefono: fila.telefono,
    instagram: fila.instagram ?? '',
    // Migracion 008: va al pie de la factura.
    correo: fila.correo ?? '',
    // Migracion 009: el contacto de la tienda (ADR-004).
    whatsapp: fila.whatsapp ?? '',
    enlaceMapa: fila.enlace_mapa ?? '',
    tiktok: fila.tiktok ?? '',
    facebook: fila.facebook ?? ''
  };
}

// Los numeros siguientes no se imprimen; solo la pantalla de RF-30 los ve.
export const filaAEdicion = (fila) => ({
  ...filaANegocio(fila),
  proximaFactura: fila.proxima_factura,
  proximaCotizacion: fila.proxima_cotizacion
});

export function cambiosAFila(cambios) {
  return Object.fromEntries(
    Object.entries(cambios).map(([campo, valor]) => [
      COLUMNAS[campo],
      OPCIONALES.includes(campo) && valor === '' ? null : valor
    ])
  );
}

async function errorDe(respuesta) {
  let cuerpo = {};
  try {
    cuerpo = await respuesta.json();
  } catch {
    // Sin cuerpo legible: se trata como falla de red.
  }
  // 23514 llega por dos reglas de la base: una restriccion de formato
  // (migracion 009) o el disparador de la 003 que no deja repetir un numero.
  if (cuerpo.code === '23514') {
    const deFormato = String(cuerpo.message ?? '').includes('check constraint');
    const mensaje = deFormato
      ? 'La base rechazó el WhatsApp o un link. Revísalos.'
      : 'Ese número ya se usó en una factura. Pon uno mayor.';
    return Object.assign(new Error(mensaje), { codigo: 'regla' });
  }
  return Object.assign(new Error(`Supabase respondio ${respuesta.status}`), { codigo: 'red' });
}

async function unaFila(respuesta) {
  if (!respuesta.ok) {
    throw await errorDe(respuesta);
  }
  const [fila] = await respuesta.json();
  if (!fila) {
    throw Object.assign(new Error('Faltan los datos del negocio.'), { codigo: 'sin-configuracion' });
  }
  return fila;
}

export function crearConfiguracionSupabase(
  token,
  obtener = (url, opciones) => fetch(url, opciones),
  conexion = CONFIG.SUPABASE
) {
  const tabla = `${conexion.URL}/rest/v1/configuracion`;
  const cabeceras = { apikey: conexion.CLAVE_PUBLICA, Authorization: `Bearer ${token}` };
  const leerFila = async () => unaFila(await obtener(`${tabla}?select=*`, { headers: cabeceras }));
  return {
    leer: async () => filaANegocio(await leerFila()),
    leerParaEditar: async () => filaAEdicion(await leerFila()),
    async actualizar(cambios) {
      const respuesta = await obtener(`${tabla}?id=eq.1`, {
        method: 'PATCH',
        headers: { ...cabeceras, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(cambiosAFila(cambios))
      });
      return filaAEdicion(await unaFila(respuesta));
    }
  };
}
