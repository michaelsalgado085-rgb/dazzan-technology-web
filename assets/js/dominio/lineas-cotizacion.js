import { CONFIG } from '../config.js';
import { lineasParaFactura, llevaIsvPorDefecto } from './cotizacion-empresa.js';

/**
 * RF-39: las lineas de la cotizacion mientras Julio la llena. Funciones
 * puras: reciben las lineas y devuelven lineas nuevas, sin tocar las de antes.
 * Cada linea tiene un id propio, porque una escrita a mano no tiene producto.
 */

export function lineaDesdeProducto(producto) {
  return {
    id: `producto-${producto.id}`,
    productoId: producto.id,
    // El nombre del inventario ya trae la marca ("Dell Latitude 5420").
    nombre: producto.nombre,
    cantidad: 1,
    precio: producto.precio,
    descuento: 0,
    llevaIsv: llevaIsvPorDefecto(producto)
  };
}

/** RN-50: escrita a mano lleva ISV; Julio la desmarca si no. */
export function lineaEscrita(id) {
  return { id: `mano-${id}`, productoId: null, nombre: '', cantidad: 1, precio: Number.NaN, descuento: 0, llevaIsv: llevaIsvPorDefecto(null) };
}

const llena = (lineas, maximo) => (lineas.length >= maximo ? `Máximo ${maximo} productos por cotización.` : '');

/**
 * Agregar un producto del inventario: si ya esta, suma uno a su cantidad.
 * Las existencias no limitan la cotizacion (no es una venta).
 */
export function agregarProducto(lineas, producto, maximo = CONFIG.COTIZACION_EMPRESA.MAXIMO_LINEAS) {
  const existente = lineas.find((linea) => linea.productoId === producto.id);
  if (existente) {
    return { lineas: cambiarLinea(lineas, existente.id, { cantidad: existente.cantidad + 1 }), aviso: '' };
  }
  const aviso = llena(lineas, maximo);
  return { lineas: aviso ? [...lineas] : [...lineas, lineaDesdeProducto(producto)], aviso };
}

export function agregarEscrita(lineas, id, maximo = CONFIG.COTIZACION_EMPRESA.MAXIMO_LINEAS) {
  const aviso = llena(lineas, maximo);
  return { lineas: aviso ? [...lineas] : [...lineas, lineaEscrita(id)], aviso };
}

export function cambiarLinea(lineas, id, cambios) {
  return lineas.map((linea) => (linea.id === id ? { ...linea, ...cambios } : linea));
}

export function quitarLinea(lineas, id) {
  return lineas.filter((linea) => linea.id !== id);
}

const escrito = (texto) => String(texto ?? '').trim() !== '';

/** RN-53: sin nada escrito no se guarda borrador ni se pregunta al descartar. */
export function cotizacionConAlgoEscrito(borrador) {
  return escrito(borrador.cliente?.empresa) || escrito(borrador.cliente?.rtn) || (borrador.lineas?.length ?? 0) > 0;
}

// RN-56: la escrita a mano pasa con lo que tiene; marca y especificaciones
// las completa Julio en la factura.
function aLineaAMano(linea, posicion) {
  return {
    productoId: `a-mano-${posicion + 1}`, aMano: true, categoria: '', marca: '', descripcion: linea.nombre ?? '', detalle: '',
    precio: linea.precio ?? Number.NaN, cantidad: linea.cantidad ?? 1, descuento: linea.descuento ?? 0, numeroSerie: ''
  };
}

/**
 * RN-53: "Convertir en factura" deja un borrador de factura (RN-44) con la
 * empresa, los productos del inventario y, desde RN-56, los escritos a mano.
 * La pantalla de factura lo recupera con el precio y las existencias de hoy.
 * El descuento general no pasa (la factura no tiene, RN-13) y se avisa.
 */
export function convertirEnFactura({ cliente = {}, lineas = [], descuentoGeneral = 0 }, clave) {
  const { aFactura } = lineasParaFactura(lineas);
  const nombres = new Map(lineas.map((linea) => [linea.productoId, linea.nombre]));
  const delInventario = aFactura.map((linea) => ({ ...linea, descripcion: nombres.get(linea.productoId), numeroSerie: '' }));
  return {
    borrador: {
      clave,
      cliente: { nombre: cliente.empresa ?? '', identificacion: cliente.rtn ?? '' },
      lineas: [...delInventario, ...lineas.filter((linea) => !linea.productoId).map((linea, posicion) => aLineaAMano(linea, posicion))],
      pagos: []
    },
    fuera: [],
    sinDescuentoGeneral: descuentoGeneral > 0
  };
}
