import { filaANegocio } from './configuracion-supabase.js';
import { detalleDeEspecificaciones } from '../../dominio/inventario.js';

/**
 * Adapter (GoF) entre la factura del dominio y las filas de Supabase:
 * traduce nombres (camelCase y snake_case) y tipos (numeric llega como
 * texto). El repositorio de facturas lo usa en las dos direcciones.
 */

// RN-56: la linea a mano manda lo que en las demas pone la base.
function lineaADatos(linea) {
  const comun = { cantidad: linea.cantidad, descuento: linea.descuento ?? 0, numero_serie: (linea.numeroSerie ?? '').trim() };
  if (!linea.aMano) {
    return { producto_id: linea.productoId, ...comun };
  }
  return {
    producto_id: null, ...comun, marca: linea.marca.trim(), descripcion: linea.descripcion.trim(),
    detalle: detalleDeEspecificaciones(linea.detalle), precio_unitario: linea.precio
  };
}

/**
 * Del dominio al formato que espera emitir_factura. Solo viaja lo que la
 * base no sabe: que producto, cuantos, descuentos y pagos. El precio no se
 * manda: la base usa el suyo.
 */
export function facturaADatos(factura) {
  return {
    cliente_nombre: factura.cliente.nombre.trim(),
    cliente_identificacion: (factura.cliente.identificacion ?? '').trim(),
    descuento_adicional: factura.descuentoAdicional ?? 0,
    lineas: factura.lineas.map(lineaADatos),
    pagos: (factura.pagos ?? []).map(({ metodo, monto }) => ({ metodo, monto })),
    // RN-43: la misma clave en un reintento devuelve la factura ya emitida.
    ...(factura.clave ? { clave_idempotencia: factura.clave } : {})
  };
}

/**
 * De la fila de la base al dominio. numeric llega como texto: se convierte.
 */
export function filaAFactura(fila) {
  return {
    id: fila.id,
    numero: fila.numero,
    emitidaEn: fila.emitida_en,
    cliente: { nombre: fila.cliente_nombre, identificacion: fila.cliente_identificacion ?? '' },
    subtotal: Number(fila.subtotal),
    descuentoAdicional: Number(fila.descuento_adicional),
    total: Number(fila.total),
    anulada: fila.anulada
  };
}

function lineaDeFila(fila) {
  return {
    cantidad: fila.cantidad,
    descripcion: fila.descripcion,
    marca: fila.marca,
    // Migracion 007. Una factura anterior no lo tiene: queda vacio.
    detalle: fila.detalle ?? '',
    precio: Number(fila.precio_unitario),
    descuento: Number(fila.descuento),
    numeroSerie: fila.numero_serie ?? '',
    importe: Number(fila.importe)
  };
}

/**
 * La factura con sus lineas y pagos, como quedo guardada: para imprimirla o
 * reimprimirla se usa lo que cobro la base, no lo que se escribio en pantalla.
 */
export function filaAFacturaCompleta(fila) {
  return {
    ...filaAFactura(fila),
    // Migracion 010: los datos del emisor con que se emitio. Antes de
    // aplicarla no existe y la impresion usa los datos de hoy.
    emisor: fila.emisor ? filaANegocio(fila.emisor) : null,
    lineas: (fila.factura_lineas ?? []).map(lineaDeFila),
    pagos: (fila.factura_pagos ?? []).map((pago) => ({ metodo: pago.metodo, monto: Number(pago.monto) }))
  };
}
