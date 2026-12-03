import { facturaConAlgoEscrito, lineasVigentes } from '../dominio/borrador-factura.js';

/**
 * Casos de uso del borrador de la factura (RN-44). Usa el mismo puerto que
 * el borrador de productos.
 *
 * @typedef {import('./borrador-producto.js').AlmacenBorrador} AlmacenBorrador
 */

/**
 * @param {object} borrador
 * @param {AlmacenBorrador} almacen
 */
export async function guardarBorradorFactura(borrador, almacen) {
  if (facturaConAlgoEscrito(borrador)) {
    await almacen.guardar(borrador);
  } else {
    await almacen.borrar();
  }
}

/**
 * El borrador pendiente, revisado contra el inventario de hoy (null si no
 * hay). La clave vuelve igual: si la factura ya se habia emitido antes de
 * recargar, la base la reconoce y no la duplica (RN-43).
 * @param {AlmacenBorrador} almacen
 * @param {object[]} inventario
 * @returns {Promise<{ borrador: object, quitados: string[] } | null>}
 */
export async function recuperarBorradorFactura(almacen, inventario) {
  const guardado = await almacen.leer();
  if (!guardado?.clave) {
    return null;
  }
  const { lineas, quitados } = lineasVigentes(guardado.lineas ?? [], inventario);
  return { borrador: { ...guardado, lineas }, quitados };
}

/**
 * Al emitir la factura o descartarla a proposito, el borrador ya no hace falta.
 * @param {AlmacenBorrador} almacen
 */
export async function descartarBorradorFactura(almacen) {
  await almacen.borrar();
}
