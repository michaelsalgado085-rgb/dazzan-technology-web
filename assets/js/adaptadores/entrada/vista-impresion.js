import { CONFIG } from '../../config.js';
import { escaparHtml, formatearMoneda } from '../../utils.js';
import { textoGarantia } from '../../dominio/producto.js';
import { NOMBRE_METODO } from './vista-factura.js';
import {
  IMPORTANTE,
  INTRODUCCION_RECOMENDACIONES,
  PROCEDIMIENTO,
  RECOMENDACIONES,
  TERMINOS
} from './texto-garantia.js';

/**
 * Las dos hojas que se imprimen (RF-26, RN-15): la factura al frente y la
 * garantia al reverso. Reciben datos y devuelven HTML para probarlas sin
 * navegador; la hoja carta y los margenes los pone impresion.css.
 *
 * El frente sigue la plantilla que el negocio usaba antes del sistema (la
 * entrego Julio el 28 de noviembre de 2026): encabezado, datos del cliente,
 * detalle con espacio libre en medio, pago y totales, garantia y la franja
 * de agradecimiento al pie. Los datos fiscales se quitaron a pedido del
 * cliente (29 de noviembre de 2026).
 */

const LEMA = 'Laptops - Tecnología - Servicio';
const GARANTIA_PLANTILLA =
  'Garantía por escrito según las condiciones entregadas con el equipo. La garantía cubre únicamente los aspectos especificados en el documento de garantía. No cubre daños físicos, líquidos, golpes, manipulación no autorizada o daños ocasionados por accesorios/electricidad.';

const fechaCorta = (fecha) =>
  new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(fecha);
const fechaLarga = (fecha) =>
  new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(fecha);

function encabezado(documento) {
  return `<header class="hoja__encabezado">
    <img class="hoja__logo" src="/assets/img/logo-factura.png" alt="Dazzan Technology" width="563" height="176">
    <div class="hoja__lema">
      <p>${LEMA}</p>
      <p>${escaparHtml(documento.negocio.direccion)}</p>
    </div>
    <div class="hoja__numero">
      <p>INVOICE # ${escaparHtml(documento.numero)}</p>
      <p>FECHA ${fechaCorta(documento.fecha)}</p>
    </div>
  </header>`;
}

function datosCliente(cliente) {
  return `<div class="hoja__datos">
    <h2>Datos del cliente</h2>
    <p>CLIENTE: ${escaparHtml(cliente.nombre)}</p>
    <p>RTN/ID: ${escaparHtml(cliente.identificacion) || '<span class="hoja__blanco"></span>'}</p>
  </div>`;
}

// Pedido del cliente el 29 de noviembre de 2026: quien emite la factura va a
// la derecha de los datos del cliente, con su razon social y su RTN.
function datosEmisor(negocio) {
  const rtn = negocio.rtn ? `<p>RTN/ID: ${escaparHtml(negocio.rtn)}</p>` : '';
  return `<div class="hoja__datos hoja__datos--emisor">
    <h2>Datos del emisor</h2>
    <p>${escaparHtml(negocio.razonSocial)}</p>
    ${rtn}
  </div>`;
}

// RF-26 / migracion 007: "Descripción" lleva las especificaciones copiadas al
// vender; una factura anterior sin ellas muestra el nombre del producto.
function filaLinea(linea) {
  return `<tr>
      <td>${linea.cantidad}</td>
      <td>${escaparHtml(linea.detalle || linea.descripcion)}</td>
      <td>${escaparHtml(`${linea.marca} ${linea.descripcion}`)}</td>
      <td>${escaparHtml(linea.numeroSerie) || '-'}</td>
      <td>${formatearMoneda(linea.precio)}</td>
      <td>${formatearMoneda(linea.descuento)}</td>
      <td>${formatearMoneda(linea.importe)}</td>
    </tr>`;
}

function detalle(lineas) {
  return `<section class="hoja__detalle">
    <h2>Detalle de productos/servicio</h2>
    <table class="hoja__tabla">
      <thead><tr>
        <th>CANT</th><th>Descripción</th><th>Marca/Modelo</th><th>No. de serie</th>
        <th>Precio Unit.</th><th>Descuento</th><th>Total</th>
      </tr></thead>
      <tbody>${lineas.map(filaLinea).join('')}</tbody>
    </table>
  </section>`;
}

// Las cuatro casillas de la plantilla; se marcan las que se usaron. Con mas
// de un metodo se anota cuanto se pago con cada uno.
function metodosDePago(pagos) {
  const varios = pagos.length > 1;
  const casillas = CONFIG.METODOS_PAGO.map((metodo) => {
    const pago = pagos.find((item) => item.metodo === metodo);
    const monto = pago && varios ? ` <span class="hoja__monto">${formatearMoneda(pago.monto)}</span>` : '';
    return `<span class="hoja__casilla${pago ? ' hoja__casilla--marcada' : ''}">${NOMBRE_METODO[metodo]}${monto}</span>`;
  }).join('');
  return `<div class="hoja__pago">
      <h2>Método de pago</h2>
      <div class="hoja__casillas">${casillas}</div>
    </div>`;
}

// RN-13: ya no se da descuento sobre el total. Una factura vieja que lo
// tuvo lo sigue mostrando al reimprimirse: la reimpresion dice lo que se cobro.
function descuentoAdicional(monto) {
  return monto > 0 ? `<div><dt>DESCUENTO ADICIONAL:</dt><dd>${formatearMoneda(monto)}</dd></div>` : '';
}

function totales(documento) {
  return `<dl class="hoja__totales">
      <div><dt>SUBTOTAL:</dt><dd>${formatearMoneda(documento.subtotal)}</dd></div>
      ${descuentoAdicional(documento.descuentoAdicional)}
      <div><dt>TOTAL:</dt><dd>${formatearMoneda(documento.total)}</dd></div>
      <p class="hoja__isv">Precios con ISV incluido</p>
    </dl>`;
}

function garantia({ meses, vence }) {
  return `<section class="hoja__garantia">
    <h2>Garantía y condiciones</h2>
    <p>${GARANTIA_PLANTILLA} ${textoGarantia(meses)}, válida hasta el ${fechaLarga(vence)}; términos al reverso.
      <strong>Conserve este invoice como comprobante de compra.</strong></p>
  </section>`;
}

// Al pie va el correo del negocio (migracion 008). Mientras no este puesto
// en la configuracion, el Instagram, para que el pie no quede cojo.
function contactoDelPie(negocio) {
  // Desde la migracion 009 el Instagram es un link; en papel basta sin "https://www.".
  const instagram = negocio.instagram.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
  return negocio.correo ? escaparHtml(negocio.correo) : `IG: ${escaparHtml(instagram)}`;
}

function pie(negocio) {
  return `<footer class="hoja__pie">
    <span>${contactoDelPie(negocio)}</span>
    <strong>¡Gracias por su compra!</strong>
    <span>TEL: ${escaparHtml(negocio.telefono)}</span>
  </footer>`;
}

export function hojaFactura(documento) {
  const anulada = documento.anulada ? '<p class="hoja__anulada">Anulada</p>' : '';
  return `<article class="hoja hoja--factura">
    ${anulada}
    ${encabezado(documento)}
    <section class="hoja__partes">
      ${datosCliente(documento.cliente)}
      ${datosEmisor(documento.negocio)}
    </section>
    ${detalle(documento.lineas)}
    <section class="hoja__cierre">
      ${metodosDePago(documento.pagos)}
      ${totales(documento)}
    </section>
    ${garantia(documento.garantia)}
    ${pie(documento.negocio)}
  </article>`;
}

const lista = (items) => items.map((item) => `<li>${item}</li>`).join('');

export function hojaGarantia() {
  const recomendaciones = RECOMENDACIONES.map(([titulo, texto]) => `<strong>${titulo}:</strong> ${texto}`);
  return `<article class="hoja hoja--garantia">
    <header class="hoja__titulo-garantia">
      <img class="hoja__logo hoja__logo--chico" src="/assets/img/logo-factura.png" alt="" width="563" height="176">
      <p>Garantía y condiciones</p>
    </header>
    <div class="hoja__columnas">
      <section>
        <h2>Recomendaciones de uso y cuidado</h2>
        <p>${INTRODUCCION_RECOMENDACIONES}</p>
        <ol>${lista(recomendaciones)}</ol>
      </section>
      <section>
        <h2>Términos y condiciones de garantía</h2>
        <ol>${lista(TERMINOS)}</ol>
      </section>
      <section>
        <h2>Procedimiento para solicitar garantía</h2>
        <ul>${lista(PROCEDIMIENTO)}</ul>
        <p class="hoja__importante"><strong>IMPORTANTE:</strong> ${IMPORTANTE}</p>
      </section>
    </div>
  </article>`;
}
