import { cambiarLinea, elegirCategoriaAMano } from '../../dominio/armar-factura.js';
import { aNumero } from './formulario-producto.js';

/**
 * Lo que Julio escribe en una linea de la factura, convertido al valor que
 * guarda el dominio. Separado de pantalla-factura.js para que la pantalla
 * solo conecte eventos y esta parte se pueda probar sin el DOM.
 */

// Vacio es cero: el descuento es opcional. Escrito, tiene que ser numero.
const montoOpcional = (texto) => (texto.trim() === '' ? 0 : aNumero(texto));

// Como se lee cada campo; lo demas es texto tal cual.
const LECTORES = { cantidad: aNumero, precio: aNumero, descuento: montoOpcional };

/**
 * @param {object[]} lineas las de la factura
 * @param {{ id: string, campo: string, texto: string }} cambio
 * @returns {{ lineas: object[], repintar: boolean }} repintar cuando cambia
 *   otro campo ademas del que se escribio (la categoria pone la plantilla).
 */
export function editarLineaFactura(lineas, { id, campo, texto }) {
  if (campo === 'categoria') {
    return { lineas: elegirCategoriaAMano(lineas, id, texto), repintar: true };
  }
  const valor = (LECTORES[campo] ?? String)(texto);
  return { lineas: cambiarLinea(lineas, id, { [campo]: valor }), repintar: false };
}
