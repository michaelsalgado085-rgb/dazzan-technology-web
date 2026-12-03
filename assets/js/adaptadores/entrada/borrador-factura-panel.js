import {
  descartarBorradorFactura,
  guardarBorradorFactura,
  recuperarBorradorFactura
} from '../../casos-de-uso/borrador-factura.js';
import { facturaConAlgoEscrito } from '../../dominio/borrador-factura.js';

/**
 * Borrador de la factura en la pantalla (RN-44). Julio va a WhatsApp a buscar
 * la identidad del cliente y vuelve; Safari puede haber recargado la pagina.
 * Cada cambio se guarda en el telefono, con la clave de la factura, y al
 * volver la factura se abre donde quedo.
 */

/**
 * @param {{ almacen: object, leerFactura: () => object }} dependencias
 *   leerFactura devuelve la factura como esta en pantalla, en forma de borrador.
 */
export function crearBorradorFactura({ almacen, leerFactura }) {
  // Mientras la pantalla se llena por codigo no se guarda nada.
  let activo = false;
  const guardar = () => (activo ? guardarBorradorFactura(leerFactura(), almacen) : Promise.resolve());
  // Al pasar a otra app es el ultimo momento seguro: despues el telefono
  // puede cerrar la pagina sin avisar.
  document.addEventListener('visibilitychange', () => document.hidden && guardar());
  return {
    activar() {
      activo = true;
      return guardar();
    },
    guardar,
    tieneAlgoEscrito: () => facturaConAlgoEscrito(leerFactura()),
    recuperar: (inventario) => recuperarBorradorFactura(almacen, inventario),
    terminar: () => descartarBorradorFactura(almacen)
  };
}

/**
 * "Descartar factura": si hay algo escrito, pregunta antes (RN-44).
 */
export function conectarDescarte(el, { tieneAlgoEscrito, alDescartar }) {
  el['descartar-factura'].addEventListener('click', () => {
    if (tieneAlgoEscrito()) {
      el['confirmar-descartar-factura'].hidden = false;
      el['si-descartar-factura'].focus();
    } else {
      alDescartar();
    }
  });
  el['no-descartar-factura'].addEventListener('click', () => {
    el['confirmar-descartar-factura'].hidden = true;
  });
  el['si-descartar-factura'].addEventListener('click', () => {
    el['confirmar-descartar-factura'].hidden = true;
    alDescartar();
  });
}
