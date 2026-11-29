import { CONFIG } from '../../config.js';
import { escaparHtml, formatearMoneda } from '../../utils.js';
import { formatearNumeroFactura } from '../../dominio/factura.js';

/**
 * Plantillas del historial de facturas (RF-28, RF-29). Datos de entrada,
 * HTML de salida: sin DOM, para probarlas.
 */

export function fechaYHora(iso) {
  return new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(iso));
}

const insigniaAnulada = (factura) => (factura.anulada ? '<span class="historial__anulada">Anulada</span>' : '');

export function filaHistorial(factura) {
  return `<li>
    <button class="historial__fila${factura.anulada ? ' historial__fila--anulada' : ''}" type="button"
      data-id="${escaparHtml(factura.id)}">
      <span class="historial__numero">${formatearNumeroFactura(factura.numero)}</span>
      <span class="historial__cliente">
        <strong>${escaparHtml(factura.cliente.nombre)}</strong>
        <span>${fechaYHora(factura.emitidaEn)}</span>
      </span>
      <span class="historial__total">${formatearMoneda(factura.total)} ${insigniaAnulada(factura)}</span>
    </button>
  </li>`;
}

export function listaHistorial(facturas, termino = '') {
  if (facturas.length === 0) {
    return termino.trim() === ''
      ? '<li class="historial__vacio">Todavía no hay facturas emitidas.</li>'
      : '<li class="historial__vacio">No hay facturas con ese número o cliente.</li>';
  }
  return facturas.map(filaHistorial).join('');
}

export function detalleHistorial(factura) {
  const identificacion = factura.cliente.identificacion
    ? `<p>RTN o identidad: ${escaparHtml(factura.cliente.identificacion)}</p>`
    : '';
  return `<p class="historial__titulo">Factura ${formatearNumeroFactura(factura.numero)} ${insigniaAnulada(factura)}</p>
    <p><strong>${escaparHtml(factura.cliente.nombre)}</strong></p>
    ${identificacion}
    <p>${fechaYHora(factura.emitidaEn)}</p>
    <p class="historial__monto">${formatearMoneda(factura.total)}</p>`;
}

export function textoConfirmarAnular(factura) {
  return `¿Anular la factura ${formatearNumeroFactura(factura.numero)} de ${factura.cliente.nombre}? El número no se vuelve a usar y los productos no regresan solos al inventario: si vuelven a estar disponibles, súbeles las existencias en el inventario.`;
}
