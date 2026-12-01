import { documentoFactura } from '../dominio/documento-factura.js';

/**
 * Caso de uso: preparar una factura para imprimirla (RF-26) o reimprimirla
 * (RF-28). Usa los datos del emisor que la factura guardo al emitirse
 * (RN-42), asi una reimpresion sale igual al original. Solo una factura sin
 * esa copia pide los datos del negocio de hoy.
 *
 * Puertos:
 * @typedef {object} LectorFacturas
 * @property {(id: string) => Promise<object>} obtener
 * @typedef {object} LectorNegocio
 * @property {() => Promise<object>} leer
 *
 * @param {string} id
 * @param {{ facturas: LectorFacturas, configuracion: LectorNegocio }} servicios
 */
export async function prepararImpresion(id, { facturas, configuracion }) {
  const factura = await facturas.obtener(id);
  const negocio = factura.emisor ?? (await configuracion.leer());
  return documentoFactura(factura, negocio);
}
