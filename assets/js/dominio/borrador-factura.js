import { lineaDesdeProducto } from './armar-factura.js';

/**
 * RN-44: la factura a medio llenar se guarda en el telefono y se recupera al
 * volver. Funciones puras: reciben el borrador y el inventario y devuelven
 * datos.
 *
 * Un borrador de factura: { clave, cliente: { nombre, identificacion },
 * lineas, pagos: [{ metodo, monto }] }, con los montos como se escribieron.
 */

const escrito = (texto) => String(texto ?? '').trim() !== '';

/**
 * Si no hay nada escrito no hace falta guardar ni preguntar antes de
 * descartar: abrir "Facturar" y salir no deja un borrador pendiente.
 */
export function facturaConAlgoEscrito(borrador) {
  return (
    escrito(borrador.cliente?.nombre) ||
    escrito(borrador.cliente?.identificacion) ||
    (borrador.lineas?.length ?? 0) > 0 ||
    (borrador.pagos?.length ?? 0) > 0
  );
}

/**
 * Las lineas del borrador con el inventario de hoy: precio y existencias al
 * dia, y fuera lo que ya no existe o se agoto mientras tanto. Se conserva lo
 * que Julio escribio en cada linea: cantidad, descuento y numero de serie.
 * @returns {{ lineas: object[], quitados: string[] }}
 */
export function lineasVigentes(lineas, inventario) {
  const vigentes = [];
  const quitados = [];
  for (const linea of lineas) {
    // RN-56: no viene del inventario, no hay nada que poner al dia.
    if (linea.aMano) {
      vigentes.push(linea);
      continue;
    }
    const producto = inventario.find((item) => String(item.id) === String(linea.productoId));
    if (!producto || producto.stock <= 0) {
      quitados.push(linea.descripcion);
      continue;
    }
    const { cantidad, descuento, numeroSerie } = linea;
    vigentes.push({ ...lineaDesdeProducto(producto), cantidad, descuento, numeroSerie });
  }
  return { lineas: vigentes, quitados };
}
