import { CONFIG } from '../config.js';
import { fechaVencimientoGarantia, formatearNumeroFactura } from './factura.js';

/**
 * Lo que va impreso en la factura (RF-26, RC-07): junta la factura guardada
 * con los datos del negocio y calcula lo que se deriva de ellos, como el
 * numero con cinco digitos (RN-24) y el vencimiento de la garantia (RN-25).
 * Devuelve datos, no HTML: el formato de pantalla o papel va en la vista.
 */

/**
 * La fecha de la venta en el reloj del local. emitida_en llega en UTC: una
 * venta a las 7 p. m. en Honduras ya es el dia siguiente en UTC.
 */
function fechaDeVenta(emitidaEn) {
  const fecha = new Date(emitidaEn);
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

export function documentoFactura(factura, negocio, meses = CONFIG.GARANTIA_MESES) {
  const fecha = fechaDeVenta(factura.emitidaEn);
  return {
    numero: formatearNumeroFactura(factura.numero),
    fecha,
    anulada: factura.anulada === true,
    negocio,
    cliente: factura.cliente,
    lineas: factura.lineas,
    pagos: factura.pagos,
    subtotal: factura.subtotal,
    descuentoAdicional: factura.descuentoAdicional,
    total: factura.total,
    garantia: { meses, vence: fechaVencimientoGarantia(fecha, meses) }
  };
}
