import { documentoFactura } from '../dominio/documento-factura.js';

/**
 * Caso de uso: preparar una factura para imprimirla (RF-26) o reimprimirla
 * (RF-28). Pide la factura como quedo guardada y los datos del negocio a la
 * vez, y el dominio arma el documento.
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
  const [factura, negocio] = await Promise.all([facturas.obtener(id), configuracion.leer()]);
  return documentoFactura(factura, negocio);
}
