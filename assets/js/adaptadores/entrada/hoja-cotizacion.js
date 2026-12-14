import { CONFIG } from '../../config.js';
import { escaparHtml, formatearMoneda, formatearTelefono } from '../../utils.js';

/**
 * La hoja impresa de la cotizacion para empresas (RF-39). Sigue el formato
 * que entrego Julio el 8 de diciembre de 2026: ondas azules en las esquinas,
 * logo, "Cotizacion de Productos", datos del cliente y del emisor, tabla azul,
 * totales a la derecha y contacto al pie. Recibe datos y devuelve HTML; la
 * hoja carta la pone hoja-cotizacion.css.
 */

const fecha = (valor) =>
  new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(valor);

/** Con muchos productos se achica todo para que quepa en una hoja. */
export function escalaDeHoja(cantidad, reglas = CONFIG.COTIZACION_EMPRESA) {
  if (cantidad <= reglas.LINEAS_HOJA_NORMAL) return 'normal';
  return cantidad <= reglas.LINEAS_HOJA_COMPACTA ? 'compacta' : 'minima';
}

// Decorativas: el lector de pantalla las salta.
const ONDA_ARRIBA = `<svg class="cotizacion-hoja__onda cotizacion-hoja__onda--arriba" viewBox="0 0 400 160" aria-hidden="true" focusable="false">
    <path d="M90 0 C170 70 290 40 400 120 L400 0 Z" class="onda-clara"/>
    <path d="M150 0 C220 55 310 30 400 85 L400 0 Z" class="onda-media"/>
    <path d="M230 0 C280 35 340 20 400 45 L400 0 Z" class="onda-oscura"/>
  </svg>`;
const ONDA_ABAJO = `<svg class="cotizacion-hoja__onda cotizacion-hoja__onda--abajo" viewBox="0 0 400 120" aria-hidden="true" focusable="false">
    <path d="M160 120 C230 60 320 90 400 20 L400 120 Z" class="onda-clara"/>
    <path d="M230 120 C280 75 340 95 400 55 L400 120 Z" class="onda-media"/>
  </svg>`;

const ICONOS = {
  correo: '<path d="M2 5h20v14H2z M2 5l10 8 10-8" fill="none" stroke="currentColor" stroke-width="2"/>',
  telefono: '<path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z" fill="currentColor"/>',
  direccion: '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" fill="currentColor"/>'
};

function contacto(icono, texto) {
  if (!texto) return '';
  return `<li><span class="cotizacion-hoja__icono"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONOS[icono]}</svg></span>${escaparHtml(texto)}</li>`;
}

function datos({ cliente, emisor }) {
  const rtnCliente = cliente.rtn ? `<p>RTN: ${escaparHtml(cliente.rtn)}</p>` : '';
  const rtnEmisor = emisor.rtn ? `<p>RTN: ${escaparHtml(emisor.rtn)}</p>` : '';
  return `<div class="cotizacion-hoja__datos">
    <div><h3>Datos del Cliente</h3><p>${escaparHtml(cliente.empresa)}</p>${rtnCliente}</div>
    <div><h3>Datos del Emisor</h3><p>${escaparHtml(emisor.razonSocial)}</p>${rtnEmisor}
      <p>${escaparHtml(formatearTelefono(emisor.telefono))}</p><p>${escaparHtml(emisor.correo)}</p></div>
  </div>`;
}

const fila = (linea) => `<tr>
      <td>${escaparHtml(linea.nombre)}</td>
      <td>${linea.cantidad}</td>
      <td>${formatearMoneda(linea.precio_sin_isv)}</td>
      <td>${linea.descuento_sin_isv > 0 ? formatearMoneda(linea.descuento_sin_isv) : '—'}</td>
      <td>${formatearMoneda(linea.subtotal)}</td>
    </tr>`;

function tabla(lineas) {
  return `<table class="cotizacion-hoja__tabla">
    <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Descuento</th><th>Subtotal</th></tr></thead>
    <tbody>${lineas.map(fila).join('')}</tbody>
  </table>`;
}

// RN-49: el descuento general aparece solo si hay; el ISV, siempre (puede ser cero).
function totales(calculo, tasa) {
  const descuento = calculo.descuento > 0 ? `<div><dt>Descuento</dt><dd>− ${formatearMoneda(calculo.descuento)}</dd></div>` : '';
  return `<dl class="cotizacion-hoja__totales">
    <div><dt>Subtotal</dt><dd>${formatearMoneda(calculo.subtotal)}</dd></div>
    ${descuento}
    <div><dt>Impuestos (${Math.round(tasa * 100)}%)</dt><dd>${formatearMoneda(calculo.isv)}</dd></div>
    <div class="cotizacion-hoja__total"><dt>TOTAL</dt><dd>${formatearMoneda(calculo.total)}</dd></div>
  </dl>`;
}

/**
 * @param {object} documento
 * @param {string} documento.numero COT-0001
 * @param {Date} documento.fecha
 * @param {Date} documento.validez
 * @param {{empresa: string, rtn: string}} documento.cliente
 * @param {object} documento.emisor los datos del negocio, como en la factura
 * @param {object} documento.calculo el resultado de calcularCotizacion
 */
export function hojaCotizacion(documento, reglas = CONFIG.COTIZACION_EMPRESA) {
  const { numero, calculo, emisor } = documento;
  const notas = reglas.NOTAS.map((nota) => `<li>${escaparHtml(nota)}</li>`).join('');
  return `<article class="cotizacion-hoja cotizacion-hoja--${escalaDeHoja(calculo.lineas.length, reglas)}">
    ${ONDA_ARRIBA}
    <img class="cotizacion-hoja__logo" src="/assets/img/logo-factura.png" alt="Dazzan Technology" width="563" height="176">
    <h2 class="cotizacion-hoja__titulo">Cotización de Productos</h2>
    <p class="cotizacion-hoja__referencia">No. ${escaparHtml(numero)} · Fecha ${fecha(documento.fecha)} · Válida hasta ${fecha(documento.validez)}</p>
    ${datos(documento)}
    ${tabla(calculo.lineas)}
    ${totales(calculo, reglas.ISV)}
    <ul class="cotizacion-hoja__notas">${notas}</ul>
    <ul class="cotizacion-hoja__contacto">
      ${contacto('correo', emisor.correo)}
      ${contacto('telefono', formatearTelefono(emisor.telefono))}
      ${contacto('direccion', emisor.direccion)}
    </ul>
    ${ONDA_ABAJO}
  </article>`;
}
