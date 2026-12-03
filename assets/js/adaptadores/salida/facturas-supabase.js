import { CONFIG } from '../../config.js';
import { formatearNumeroFactura } from '../../dominio/factura.js';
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
 * 23505 (409 Conflict): la clave de la factura ya se uso con otros datos
 * (RN-43); en details viene el numero de la factura que ya existe.
 * 23514 son las reglas de la base (sin existencias, pagos que no cuadran) y
 * P0002 la factura que no existe o ya estaba anulada: su mensaje ya esta
 * escrito para quien factura. 42501 o 401: la sesion no puede facturar.
 */
function errorDeFactura(status, cuerpo) {
  if (cuerpo.code === '23505') {
    const numero = Number(cuerpo.details);
    const cual = Number.isInteger(numero) && numero > 0 ? ` como la #${formatearNumeroFactura(numero)}` : '';
    const mensaje = `Esta factura ya se emitió${cual} con otros datos. Revísala en Facturas emitidas; si es otra venta, recarga la página para empezar una nueva.`;
    return Object.assign(new Error(mensaje), { codigo: 'duplicada' });
  }
  if (cuerpo.code === '23514' || cuerpo.code === 'P0002') {
    return Object.assign(new Error(cuerpo.message), { codigo: 'regla' });
  }
  if (cuerpo.code === '42501' || status === 401) {
    return Object.assign(new Error('Tu sesión no tiene permiso para facturar.'), { codigo: 'sesion' });
  }
  return Object.assign(new Error(`Supabase respondio ${status}`), { codigo: 'red' });
}

const COLUMNAS_HISTORIAL = 'id,numero,emitida_en,cliente_nombre,cliente_identificacion,subtotal,descuento_adicional,total,anulada';

/**
 * RF-28: la consulta del historial, de la mas nueva a la mas vieja. Si lo
 * buscado son solo numeros, busca ese numero de factura; si no, por el nombre
 * del cliente. Los caracteres que PostgREST usa como sintaxis se quitan.
 */
export function consultaDeHistorial({ termino = '', desde = 0 } = {}, porPagina = CONFIG.FACTURAS_POR_PAGINA) {
  const parametros = new URLSearchParams({
    select: COLUMNAS_HISTORIAL,
    order: 'numero.desc',
    limit: String(porPagina),
    offset: String(desde)
  });
  const limpio = termino.trim();
  if (/^\d+$/.test(limpio)) {
    parametros.set('numero', `eq.${Number(limpio)}`);
  } else if (limpio !== '') {
    parametros.set('cliente_nombre', `ilike.*${limpio.replace(/[*,()]/g, ' ')}*`);
  }
  return parametros.toString();
}

async function pedir(url, opciones, obtener) {
  const respuesta = await obtener(url, opciones);
  if (!respuesta.ok) {
    throw errorDeFactura(respuesta.status, await leerError(respuesta));
  }
  return respuesta.json();
}

async function listarFacturas(filtro, { obtener, conexion, encabezados }) {
  const filas = await pedir(`${conexion.URL}/rest/v1/facturas?${consultaDeHistorial(filtro)}`, { headers: encabezados }, obtener);
  return filas.map(filaAFactura);
}

async function anularFactura(id, { obtener, conexion, encabezados }) {
  const fila = await pedir(
    `${conexion.URL}/rest/v1/rpc/anular_factura`,
    { method: 'POST', headers: encabezados, body: JSON.stringify({ factura_id: id }) },
    obtener
  );
  return filaAFactura(fila);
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
    emitir: (factura) => enviarFactura(factura, contexto),
    listar: (filtro) => listarFacturas(filtro, contexto),
    anular: (id) => anularFactura(id, contexto)
  };
}
