import { CONFIG } from '../../config.js';
import { escaparHtml, formatearMoneda } from '../../utils.js';
import { formatearNumeroFactura } from '../../dominio/factura.js';
import { saldoPorPagar } from '../../dominio/armar-factura.js';
import { miniaturaInventario } from './vista-inventario.js';

/**
 * Plantillas de la pantalla de factura (RF-24, RF-25). Reciben datos y
 * devuelven HTML: no leen ni escriben el DOM, por eso se pueden probar.
 */

export const NOMBRE_METODO = Object.freeze({
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
  financiamiento: 'Financiamiento'
});

export function resultadosFactura(productos, maximo = CONFIG.FACTURA_RESULTADOS_MAXIMOS) {
  return productos
    .slice(0, maximo)
    .map(
      (producto) => `<li>
      <button class="factura__resultado" type="button" data-id="${escaparHtml(producto.id)}">
        ${miniaturaInventario(producto)}
        <span class="factura__resultado-texto">
          <strong>${escaparHtml(producto.nombre)}</strong>
          <span>${escaparHtml(producto.marca)} · ${producto.stock} en existencia</span>
        </span>
        <span class="factura__resultado-precio">${formatearMoneda(producto.precio)}</span>
      </button>
    </li>`
    )
    .join('');
}

export { importeVisible, lineaFactura, lineasFactura } from './vista-lineas-factura.js';


/**
 * Un cuadro por metodo de pago (RN-14), con su monto escondido: solo hace
 * falta escribirlo cuando se paga con mas de un metodo.
 */
export function opcionesPago(metodos = CONFIG.METODOS_PAGO) {
  return metodos
    .map((metodo) => {
      const nombre = NOMBRE_METODO[metodo] ?? metodo;
      return `<div class="pago">
      <label class="pago__metodo"><input type="checkbox" name="metodo" value="${metodo}"> ${nombre}</label>
      <label class="visualmente-oculto" for="monto-${metodo}">Monto en ${nombre.toLowerCase()}</label>
      <input class="campo__entrada pago__monto" id="monto-${metodo}" data-monto="${metodo}" type="text"
        inputmode="decimal" placeholder="L 0.00" hidden>
    </div>`;
    })
    .join('');
}

function montoVisible(monto) {
  return Number.isFinite(monto) ? formatearMoneda(monto) : '—';
}

// RN-13: solo hay descuento por producto, ya restado en cada importe.
export function resumenTotales({ subtotal, total }) {
  return `<div><dt>Subtotal</dt><dd>${montoVisible(subtotal)}</dd></div>
    <div class="factura__total"><dt>Total</dt><dd>${montoVisible(total)}</dd></div>`;
}

/**
 * RN-21: con varios metodos hay que decir cuanto falta o cuanto sobra.
 */
export function textoSaldo(saldo) {
  if (saldo === 0) {
    return 'Los pagos cubren el total.';
  }
  return saldo > 0 ? `Falta ${formatearMoneda(saldo)}.` : `Sobra ${formatearMoneda(-saldo)}.`;
}

/**
 * Lo que se le dice a quien factura sobre el pago, segun el total y los
 * metodos elegidos.
 */
export function mensajeSaldo(total, elegidos) {
  if (total === 0) {
    return 'Total cero: no lleva pagos.';
  }
  if (!Number.isFinite(total) || elegidos.length === 0) {
    return '';
  }
  if (elegidos.length > 1) {
    return textoSaldo(saldoPorPagar(total, elegidos));
  }
  const nombre = NOMBRE_METODO[elegidos[0].metodo] ?? elegidos[0].metodo;
  return `Paga ${formatearMoneda(total)} en ${nombre.toLowerCase()}.`;
}

export function textoConfirmar(cliente, total) {
  return `¿Emitir la factura a nombre de ${cliente.trim()} por ${formatearMoneda(total)}? Descuenta las existencias y no se puede deshacer, solo anular.`;
}

/**
 * RN-44: el aviso al recuperar la factura a medio llenar, y que productos se
 * quitaron porque ya no hay en existencia.
 */
export function textoBorradorRecuperado(quitados) {
  const base = 'Recuperamos la factura que estabas llenando.';
  if (quitados.length === 0) {
    return base;
  }
  const lista = quitados.length > 1 ? `${quitados.slice(0, -1).join(', ')} y ${quitados.at(-1)}` : quitados[0];
  return `${base} Se quitó ${lista} porque ya no hay en existencia.`;
}

export function textoEmitida(factura) {
  return `Factura ${formatearNumeroFactura(factura.numero)} emitida a nombre de ${factura.cliente.nombre}, por ${formatearMoneda(factura.total)}.`;
}

/**
 * Las reglas de la base y la falta de permiso ya traen su mensaje para quien
 * factura; cualquier otra falla se explica igual.
 */
export function mensajeDeError(error) {
  return ['regla', 'sesion', 'duplicada'].includes(error.codigo)
    ? error.message
    : 'No se pudo emitir. Revisa tu internet e intenta de nuevo.';
}

/**
 * Lo que impide emitir, como aviso: cada cosa una sola vez, en una lista.
 * Dos reglas pueden decir lo mismo de dos maneras; un aviso repetido no
 * ayuda.
 */
export function avisosFactura(errores) {
  const unicos = [...new Set(errores)];
  if (unicos.length === 0) {
    return '';
  }
  const items = unicos.map((error) => `<li>${escaparHtml(error)}</li>`).join('');
  return `<p class="factura__avisos-titulo">Revisa antes de emitir</p><ul>${items}</ul>`;
}
