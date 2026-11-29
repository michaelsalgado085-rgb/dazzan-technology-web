import { CONFIG } from '../../config.js';
import { facturaADatos, filaAFactura, filaAFacturaCompleta } from './traductor-facturas-supabase.js';

/**
 * Adaptador de salida que cumple el puerto RepositorioFacturas (ver
 * casos-de-uso/emitir-factura.js) con la funcion emitir_factura de la base.
 * La base hace todo en una transaccion: numero, lineas, existencias y pagos,
 * o nada (migracion 003).
 */

async function leerError(respuesta) {
  try {
    return await respuesta.json();
  } catch {
    return {};
  }
}

/**
 * 23514 son las reglas de la base (sin existencias, pagos que no cuadran):
 * su mensaje ya esta escrito para quien factura. 42501 o 401: la sesion no
 * puede facturar.
 */
function errorDeFactura(status, cuerpo) {
  if (cuerpo.code === '23514') {
    return Object.assign(new Error(cuerpo.message), { codigo: 'regla' });
  }
  if (cuerpo.code === '42501' || status === 401) {
    return Object.assign(new Error('Tu sesión no tiene permiso para facturar.'), { codigo: 'sesion' });
  }
  return Object.assign(new Error(`Supabase respondio ${status}`), { codigo: 'red' });
}

async function pedirFactura(id, { obtener, conexion, encabezados }) {
  // Las lineas salen ordenadas por descripcion: la tabla no guarda el orden en
  // que se agregaron, y asi una reimpresion sale siempre igual.
  const consulta = `id=eq.${encodeURIComponent(id)}&select=*,factura_lineas(*),factura_pagos(*)&factura_lineas.order=descripcion`;
  const respuesta = await obtener(`${conexion.URL}/rest/v1/facturas?${consulta}`, { headers: encabezados });
  if (!respuesta.ok) {
    throw errorDeFactura(respuesta.status, await leerError(respuesta));
  }
  const [fila] = await respuesta.json();
  if (!fila) {
    throw Object.assign(new Error('No se encontró la factura.'), { codigo: 'no-existe' });
  }
  return filaAFacturaCompleta(fila);
}

async function enviarFactura(factura, { obtener, conexion, encabezados }) {
  const respuesta = await obtener(`${conexion.URL}/rest/v1/rpc/emitir_factura`, {
    method: 'POST',
    headers: encabezados,
    body: JSON.stringify({ datos: facturaADatos(factura) })
  });
  if (!respuesta.ok) {
    throw errorDeFactura(respuesta.status, await leerError(respuesta));
  }
  return filaAFactura(await respuesta.json());
}

export function crearFacturasSupabase(
  token,
  obtener = (url, opciones) => fetch(url, opciones),
  conexion = CONFIG.SUPABASE
) {
  const encabezados = {
    apikey: conexion.CLAVE_PUBLICA,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
  const contexto = { obtener, conexion, encabezados };
  return {
    obtener: (id) => pedirFactura(id, contexto),
    emitir: (factura) => enviarFactura(factura, contexto)
  };
}
