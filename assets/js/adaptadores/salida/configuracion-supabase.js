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
  proximaFactura: 'proxima_factura'
});
// Los opcionales vacios se guardan como null, igual que los dejo la migracion.
const OPCIONALES = Object.freeze(['rtn', 'instagram', 'correo']);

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

// La factura no imprime el numero siguiente; solo la pantalla de RF-30 lo ve.
export const filaAEdicion = (fila) => ({ ...filaANegocio(fila), proximaFactura: fila.proxima_factura });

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
  // 23514: el disparador de la migracion 003 no deja repetir un numero ya usado.
  if (cuerpo.code === '23514') {
    return Object.assign(new Error('Ese número ya se usó en una factura. Pon uno mayor.'), { codigo: 'regla' });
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
