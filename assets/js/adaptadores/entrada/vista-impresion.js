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
 */

const fechaCorta = (fecha) =>
  new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(fecha);
const fechaLarga = (fecha) =>
  new Intl.DateTimeFormat(CONFIG.MONEDA_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(fecha);

// Un dato fiscal vacio se imprime como raya para llenar a mano (RN-16).
const enBlanco = (valor) => escaparHtml(valor) || '<span class="hoja__blanco"></span>';

function encabezado(documento) {
  const { negocio } = documento;
  return `<header class="hoja__encabezado">
    <img class="hoja__logo" src="/assets/img/logo.png" alt="" width="512" height="512">
    <div class="hoja__negocio">
      <p class="hoja__comercial">${escaparHtml(negocio.nombreComercial)}</p>
      <p>${escaparHtml(negocio.razonSocial)}</p>
      <p>RTN ${escaparHtml(negocio.rtn)}</p>
      <p>${escaparHtml(negocio.direccion)}</p>
      <p>Tel. ${escaparHtml(negocio.telefono)}</p>
    </div>
    <div class="hoja__numero">
      <p class="hoja__tipo">Factura</p>
      <p>N.º <strong>${escaparHtml(documento.numero)}</strong></p>
      <p>Fecha: ${fechaCorta(documento.fecha)}</p>
    </div>
  </header>`;
}

function filaLinea(linea) {
  return `<tr>
      <td class="hoja__num">${linea.cantidad}</td>
      <td>${escaparHtml(linea.descripcion)}</td>
      <td>${escaparHtml(linea.marca)}</td>
      <td>${escaparHtml(linea.numeroSerie)}</td>
      <td class="hoja__num">${formatearMoneda(linea.precio)}</td>
      <td class="hoja__num">${linea.descuento > 0 ? formatearMoneda(linea.descuento) : ''}</td>
      <td class="hoja__num">${formatearMoneda(linea.importe)}</td>
    </tr>`;
}

function tablaLineas(lineas) {
  return `<table class="hoja__tabla">
    <thead><tr>
      <th class="hoja__num">Cant.</th><th>Descripción</th><th>Marca</th><th>N.º de serie</th>
      <th class="hoja__num">Precio unitario</th><th class="hoja__num">Descuento</th><th class="hoja__num">Total</th>
    </tr></thead>
    <tbody>${lineas.map(filaLinea).join('')}</tbody>
  </table>`;
}

function textoPagos(pagos) {
  if (pagos.length === 0) {
    return 'Sin pago (total cero).';
  }
  return pagos.map((pago) => `${NOMBRE_METODO[pago.metodo] ?? escaparHtml(pago.metodo)} ${formatearMoneda(pago.monto)}`).join(' · ');
}

function resumen(documento) {
  return `<section class="hoja__resumen">
    <p class="hoja__pago"><strong>Forma de pago:</strong> ${textoPagos(documento.pagos)}</p>
    <dl class="hoja__totales">
      <div><dt>Subtotal</dt><dd>${formatearMoneda(documento.subtotal)}</dd></div>
      <div><dt>Descuento sobre el total</dt><dd>${formatearMoneda(documento.descuentoAdicional)}</dd></div>
      <div class="hoja__total"><dt>Total</dt><dd>${formatearMoneda(documento.total)}</dd></div>
      <p class="hoja__isv">Precios con ISV incluido</p>
    </dl>
  </section>`;
}

function pie(documento) {
  const { negocio, garantia } = documento;
  return `<section class="hoja__garantia">
      <strong>${textoGarantia(garantia.meses)}.</strong> Válida hasta el ${fechaLarga(garantia.vence)}.
      Consulte los términos y condiciones al reverso de esta hoja.
    </section>
    <section class="hoja__fiscal">
      <p>CAI: ${enBlanco(negocio.cai)}</p>
      <p>Rango autorizado: ${enBlanco(negocio.rangoAutorizado)}</p>
      <p>Fecha límite de emisión: ${enBlanco(negocio.fechaLimiteEmision)}</p>
    </section>
    <footer class="hoja__pie">Instagram @${escaparHtml(negocio.instagram)} · WhatsApp ${escaparHtml(negocio.telefono)}</footer>`;
}

export function hojaFactura(documento) {
  const anulada = documento.anulada ? '<p class="hoja__anulada">Anulada</p>' : '';
  return `<article class="hoja hoja--factura">
    ${anulada}
    ${encabezado(documento)}
    <section class="hoja__cliente">
      <p><strong>Cliente:</strong> ${escaparHtml(documento.cliente.nombre)}</p>
      <p><strong>RTN o identidad:</strong> ${enBlanco(documento.cliente.identificacion)}</p>
    </section>
    ${tablaLineas(documento.lineas)}
    ${resumen(documento)}
    ${pie(documento)}
  </article>`;
}

const lista = (items) => items.map((item) => `<li>${item}</li>`).join('');

export function hojaGarantia() {
  const recomendaciones = RECOMENDACIONES.map(([titulo, texto]) => `<strong>${titulo}:</strong> ${texto}`);
  return `<article class="hoja hoja--garantia">
    <header class="hoja__titulo-garantia">
      <img class="hoja__logo hoja__logo--chico" src="/assets/img/logo.png" alt="" width="512" height="512">
      <p>Dazzan Technology · Garantía</p>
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
