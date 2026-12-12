import { CONFIG } from '../config.js';

/**
 * RF-39: la cotizacion formal para empresas. Funciones puras: reciben datos y
 * devuelven datos. Todo el dinero se calcula en centavos enteros para que la
 * suma de lo que se ve cuadre siempre con el total.
 *
 * RN-49: los precios se escriben con ISV incluido, como en la tienda. En las
 * lineas que llevan ISV se muestra el precio sin ISV y el impuesto va aparte
 * en el resumen; el total no cambia. El descuento general se resta antes del
 * impuesto (repartido entre las lineas segun su importe).
 */

const centavos = (valor) => Math.round((Number(valor) + Number.EPSILON) * 100);
const lempiras = (valorCentavos) => valorCentavos / 100;

// RN-50: los productos nuevos llevan ISV y los usados no. Uno escrito a mano
// lo lleva, porque casi siempre es un accesorio nuevo. Julio lo puede cambiar.
export function llevaIsvPorDefecto(producto) {
  return producto ? producto.condicion === 'nuevo' : true;
}

function importeDe(linea) {
  return Math.round(linea.cantidad * centavos(linea.precio)) - centavos(linea.descuento ?? 0);
}

// Reparte el descuento general entre las lineas segun su importe; lo que
// sobra por redondeo va a la ultima linea con importe.
function repartir(descuento, importes) {
  const bruto = importes.reduce((suma, importe) => suma + importe, 0);
  const partes = importes.map((importe) => (bruto > 0 ? Math.floor((descuento * importe) / bruto) : 0));
  const ultima = importes.findLastIndex((importe) => importe > 0);
  if (ultima >= 0) {
    partes[ultima] += descuento - partes.reduce((suma, parte) => suma + parte, 0);
  }
  return partes;
}

function lineaCalculada(linea, importe, factor) {
  return {
    ...linea,
    precio_sin_isv: lempiras(Math.round(centavos(linea.precio) / factor)),
    descuento_sin_isv: lempiras(Math.round(centavos(linea.descuento ?? 0) / factor)),
    subtotal: lempiras(Math.round(importe / factor))
  };
}

/**
 * @param {Array<{cantidad: number, precio: number, descuento?: number, llevaIsv: boolean}>} lineas
 * @returns {{lineas: object[], subtotal: number, descuento: number, isv: number, total: number}}
 */
export function calcularCotizacion(lineas, descuentoGeneral = 0, tasa = CONFIG.COTIZACION_EMPRESA.ISV) {
  const importes = lineas.map(importeDe);
  const bruto = importes.reduce((suma, importe) => suma + importe, 0);
  const descuento = Math.min(Math.max(centavos(descuentoGeneral), 0), Math.max(bruto, 0));
  const partes = repartir(descuento, importes);
  const factores = lineas.map((linea) => (linea.llevaIsv ? 1 + tasa : 1));
  const isv = Math.round(lineas.reduce((suma, linea, i) => (
    linea.llevaIsv ? suma + ((importes[i] - partes[i]) * tasa) / factores[i] : suma
  ), 0));
  const calculadas = lineas.map((linea, i) => lineaCalculada(linea, importes[i], factores[i]));
  const subtotal = calculadas.reduce((suma, linea) => suma + centavos(linea.subtotal), 0);
  const total = bruto - descuento;
  // El descuento que se muestra absorbe el redondeo: subtotal - descuento + isv = total.
  return { lineas: calculadas, subtotal: lempiras(subtotal), descuento: lempiras(subtotal + isv - total), isv: lempiras(isv), total: lempiras(total) };
}

/** RN-51: COT-0001, COT-0002... Pasado 9999 el numero sigue creciendo. */
export function numeroCotizacion(numero, reglas = CONFIG.COTIZACION_EMPRESA) {
  return `${reglas.PREFIJO}${String(numero).padStart(reglas.DIGITOS_NUMERO, '0')}`;
}

/** RN-52: valida por 15 dias desde la fecha de la cotizacion. */
export function fechaDeValidez(fecha, dias = CONFIG.COTIZACION_EMPRESA.VALIDEZ_DIAS) {
  const validez = new Date(fecha);
  validez.setDate(validez.getDate() + dias);
  return validez;
}

function erroresDeLinea(linea, posicion) {
  const errores = [];
  const nombre = `Producto ${posicion}`;
  if (!String(linea.nombre ?? '').trim()) errores.push(`${nombre}: escribe el nombre.`);
  if (!Number.isInteger(linea.cantidad) || linea.cantidad < 1) errores.push(`${nombre}: la cantidad debe ser un número entero de 1 o más.`);
  if (!(linea.precio > 0)) errores.push(`${nombre}: el precio debe ser mayor que cero.`);
  const descuento = linea.descuento ?? 0;
  if (!(descuento >= 0) || descuento > linea.cantidad * linea.precio) {
    errores.push(`${nombre}: el descuento debe estar entre cero y el importe del producto.`);
  }
  return errores;
}

function erroresDeCliente(cliente, digitosRtn) {
  const errores = [];
  if (!String(cliente.empresa ?? '').trim()) errores.push('Escribe el nombre de la empresa.');
  const rtn = String(cliente.rtn ?? '').replaceAll(/\D/g, '');
  if (rtn !== '' && rtn.length !== digitosRtn) errores.push(`El RTN debe tener ${digitosRtn} dígitos.`);
  return errores;
}

/** RF-39: lo que falta o esta mal antes de imprimir. Lista vacia = lista. */
export function erroresCotizacion({ cliente = {}, lineas = [], descuentoGeneral = 0 }, reglas = CONFIG.COTIZACION_EMPRESA, digitosRtn = CONFIG.RTN_DIGITOS) {
  const errores = erroresDeCliente(cliente, digitosRtn);
  if (lineas.length === 0) errores.push('Agrega al menos un producto.');
  if (lineas.length > reglas.MAXIMO_LINEAS) errores.push(`Máximo ${reglas.MAXIMO_LINEAS} productos por cotización.`);
  lineas.forEach((linea, i) => errores.push(...erroresDeLinea(linea, i + 1)));
  const bruto = lineas.reduce((suma, linea) => suma + linea.cantidad * linea.precio - (linea.descuento ?? 0), 0);
  if (!(descuentoGeneral >= 0) || descuentoGeneral > Math.max(bruto, 0)) {
    errores.push('El descuento general debe estar entre cero y el total.');
  }
  return errores;
}

/**
 * RN-53: al convertir en factura pasan solo los productos del inventario; los
 * escritos a mano no tienen existencias y se avisan por nombre.
 */
export function lineasParaFactura(lineas) {
  return {
    aFactura: lineas.filter((linea) => linea.productoId).map(({ productoId, cantidad, descuento = 0 }) => ({ productoId, cantidad, descuento })),
    fuera: lineas.filter((linea) => !linea.productoId).map((linea) => linea.nombre)
  };
}
