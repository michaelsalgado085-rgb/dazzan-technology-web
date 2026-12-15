import { CONFIG } from '../config.js';
import { formatearMoneda, redondearDosDecimales } from '../utils.js';
import { detalleDeEspecificaciones, lineasSinFormato } from './inventario.js';

/**
 * Reglas de la factura (RN-10 a RN-25). Funciones puras: reciben la factura
 * como datos y devuelven datos. No saben si la factura se guarda en Supabase,
 * en otro proveedor o en memoria; eso lo resuelve el repositorio.
 */

/**
 * RN-24: numero con ceros a la izquierda. Pasado el limite de digitos se
 * imprime completo: nunca se recorta un numero.
 */
export function formatearNumeroFactura(numero) {
  if (!Number.isInteger(numero) || numero <= 0) {
    throw new RangeError('El numero de factura debe ser un entero mayor que cero');
  }
  return String(numero).padStart(CONFIG.FACTURA_DIGITOS, '0');
}

/**
 * RN-25: vence el mismo dia, tantos meses despues. Si ese dia no existe, los
 * dias que sobran pasan al mes siguiente, como pidio el cliente: el 30 de
 * noviembre de 2026 vence el 2 de marzo de 2027. Es justo lo que hace Date
 * al desbordar el mes, por eso no hay que corregir nada.
 */
export function fechaVencimientoGarantia(fechaVenta, meses = CONFIG.GARANTIA_MESES) {
  return new Date(
    fechaVenta.getFullYear(),
    fechaVenta.getMonth() + meses,
    fechaVenta.getDate()
  );
}

/**
 * RN-13: precio por cantidad, menos el descuento acordado para esa linea.
 */
export function importeLineaFactura(linea) {
  return redondearDosDecimales(linea.precio * linea.cantidad - (linea.descuento ?? 0));
}

/**
 * RN-08 y RN-13: sin ISV. El total es el subtotal menos el descuento adicional.
 */
export function totalesFactura(factura) {
  const subtotal = redondearDosDecimales(
    (factura.lineas ?? []).reduce((suma, linea) => suma + importeLineaFactura(linea), 0)
  );
  const descuentoAdicional = factura.descuentoAdicional ?? 0;
  return {
    subtotal,
    descuentoAdicional,
    total: redondearDosDecimales(subtotal - descuentoAdicional)
  };
}

function validarCliente(factura) {
  const nombre = factura.cliente?.nombre ?? '';
  // RN-11
  return nombre.trim() === '' ? ['Escribe el nombre del cliente.'] : [];
}

function erroresDeLinea(linea) {
  const errores = [];
  if (!Number.isInteger(linea.cantidad) || linea.cantidad <= 0) {
    errores.push(`La cantidad de ${linea.descripcion} debe ser un entero mayor que cero.`);
  } else if (linea.existencias !== undefined && linea.cantidad > linea.existencias) {
    errores.push(`Solo hay ${linea.existencias} de ${linea.descripcion} en existencia.`);
  }
  const descuento = linea.descuento ?? 0;
  // !Number.isFinite atrapa un descuento a medio escribir (NaN), que de otro
  // modo pasaria las dos comparaciones.
  if (!Number.isFinite(descuento) || descuento < 0 || descuento > linea.precio * linea.cantidad) {
    // RN-13
    errores.push(`El descuento de ${linea.descripcion} va de cero hasta su importe.`);
  }
  return errores;
}

function validarLineas(factura) {
  if (!factura.lineas?.length) {
    // RN-19
    return ['Agrega al menos un producto.'];
  }
  return factura.lineas.flatMap(erroresDeLinea);
}

const sinEscribir = (texto) => String(texto ?? '').trim() === '';

function erroresDeLineaAMano(linea) {
  const errores = [];
  if (sinEscribir(linea.marca)) {
    errores.push('Escribe la marca del producto escrito a mano.');
  }
  if (sinEscribir(linea.descripcion)) {
    errores.push('Escribe el modelo del producto escrito a mano.');
    return errores;
  }
  // RN-57: la plantilla vacia no cuenta; cada linea lleva dos puntos.
  if (detalleDeEspecificaciones(linea.detalle) === '') {
    errores.push(`Escribe las especificaciones de ${linea.descripcion}.`);
  }
  for (const sinFormato of lineasSinFormato(linea.detalle)) {
    errores.push(`La especificación "${sinFormato}" de ${linea.descripcion} necesita dos puntos, por ejemplo "RAM: 16 GB".`);
  }
  if (!(linea.precio > 0)) {
    errores.push(`Escribe el precio de ${linea.descripcion}.`);
  }
  return errores;
}

// RN-56: lo que el inventario no le da a una linea escrita a mano.
function validarLineasAMano(factura) {
  return (factura.lineas ?? []).filter((linea) => linea.aMano).flatMap(erroresDeLineaAMano);
}

function validarDescuentoAdicional(factura) {
  const { subtotal, descuentoAdicional } = totalesFactura(factura);
  if (!Number.isFinite(descuentoAdicional) || descuentoAdicional < 0 || descuentoAdicional > subtotal) {
    // RN-13
    return ['El descuento sobre el total va de cero hasta el subtotal.'];
  }
  return [];
}

function erroresDePago(pago) {
  const errores = [];
  if (!CONFIG.METODOS_PAGO.includes(pago.metodo)) {
    // RN-14
    errores.push(`"${pago.metodo}" no es un método de pago aceptado.`);
  }
  if (!(pago.monto > 0)) {
    // RN-22. Dice el metodo: con dos montos vacios salen dos avisos distintos.
    errores.push(`Escribe cuánto se pagó con ${pago.metodo}.`);
  }
  return errores;
}

function validarPagos(factura) {
  const pagos = factura.pagos ?? [];
  const errores = pagos.flatMap(erroresDePago);
  const metodos = pagos.map((pago) => pago.metodo);
  if (new Set(metodos).size !== metodos.length) {
    // RN-23
    errores.push('Un método de pago no se repite en la misma factura.');
  }
  const pagado = redondearDosDecimales(pagos.reduce((suma, pago) => suma + pago.monto, 0));
  const { total } = totalesFactura(factura);
  // RN-21. Sin ningun pago, decir "suman 0" confunde: se pide elegir como
  // pago. Si falta un monto o el total no se puede calcular, ya se aviso por
  // otro lado: la suma no se puede decir.
  const sePuedeComparar = errores.length === 0 && Number.isFinite(total) && Number.isFinite(pagado);
  if (pagos.length === 0 && total > 0) {
    errores.push('Elige cómo pagó el cliente.');
  } else if (sePuedeComparar && pagado !== total) {
    errores.push(`Los pagos suman ${formatearMoneda(pagado)} y el total es ${formatearMoneda(total)}.`);
  }
  return errores;
}

// Cada regla es una funcion independiente. Una regla nueva es una funcion mas
// en esta lista; las demas no se tocan (abierto a extension, cerrado a
// modificacion).
const VALIDACIONES = [validarCliente, validarLineas, validarLineasAMano, validarDescuentoAdicional, validarPagos];

/**
 * Todo lo que impide emitir la factura, en palabras para quien factura.
 * Una lista vacia significa que la factura es valida.
 */
export function erroresDeFactura(factura) {
  return VALIDACIONES.flatMap((validar) => validar(factura));
}
