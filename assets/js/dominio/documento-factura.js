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

// Identidad hondureña: 13 digitos en grupos 4-4-5. RTN: 14 digitos, 4-4-6.
const GRUPOS_POR_LARGO = Object.freeze({ 13: [4, 4, 5], 14: [4, 4, 6] });

/**
 * El RTN o la identidad con guiones, como se escriben a mano: "0501-9024-076200".
 * Acepta lo escrito con o sin guiones ni espacios. Si no tiene 13 ni 14
 * digitos se deja como se escribio: no se inventa un formato que no es.
 */
export function formatearIdentificacion(texto = '') {
  const digitos = String(texto).replace(/\D/g, '');
  const grupos = GRUPOS_POR_LARGO[digitos.length];
  if (!grupos) {
    return String(texto).trim();
  }
  let inicio = 0;
  return grupos
    .map((largo) => {
      const parte = digitos.slice(inicio, inicio + largo);
      inicio += largo;
      return parte;
    })
    .join('-');
}

export function documentoFactura(factura, negocio, meses = CONFIG.GARANTIA_MESES) {
  const fecha = fechaDeVenta(factura.emitidaEn);
  return {
    numero: formatearNumeroFactura(factura.numero),
    fecha,
    anulada: factura.anulada === true,
    negocio: { ...negocio, rtn: formatearIdentificacion(negocio.rtn) },
    cliente: { ...factura.cliente, identificacion: formatearIdentificacion(factura.cliente.identificacion) },
    lineas: factura.lineas,
    pagos: factura.pagos,
    subtotal: factura.subtotal,
    descuentoAdicional: factura.descuentoAdicional,
    total: factura.total,
    garantia: { meses, vence: fechaVencimientoGarantia(fecha, meses) }
  };
}
