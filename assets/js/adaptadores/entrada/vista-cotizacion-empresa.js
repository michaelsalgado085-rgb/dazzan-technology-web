import { escaparHtml, formatearMoneda } from '../../utils.js';

/**
 * Plantillas de la pantalla de cotizacion para empresas (RF-39). Reciben
 * datos y devuelven HTML: no tocan el DOM, por eso se prueban sin navegador.
 * Usan las mismas piezas visuales que la factura, para que el panel se vea
 * igual en todas sus pantallas.
 */

// Un numero a medio escribir (NaN) se muestra vacio, no como "NaN".
const valor = (numero) => (Number.isFinite(numero) ? numero : '');
const dinero = (numero) => (Number.isFinite(numero) ? formatearMoneda(numero) : '—');

function campo(linea, { nombre, etiqueta, tipo }) {
  const id = `${nombre}-${escaparHtml(linea.id)}`;
  const atributos = tipo === 'cantidad' ? 'type="number" inputmode="numeric" min="1" step="1"' : 'type="text" inputmode="decimal"';
  return `<div class="campo">
        <label class="campo__etiqueta" for="${id}">${etiqueta}</label>
        <input class="campo__entrada" id="${id}" data-id="${escaparHtml(linea.id)}" data-campo="${nombre}"
          value="${valor(linea[nombre])}" ${atributos}>
      </div>`;
}

// Del inventario el nombre queda fijo; escrito a mano, se escribe aqui.
function nombre(linea) {
  if (linea.productoId) {
    return `<span><strong>${escaparHtml(linea.nombre)}</strong> <span class="cotizacion__origen">Del inventario</span></span>`;
  }
  const id = `nombre-${escaparHtml(linea.id)}`;
  return `<div class="campo cotizacion__nombre">
      <label class="campo__etiqueta" for="${id}">Producto escrito a mano</label>
      <input class="campo__entrada" id="${id}" data-id="${escaparHtml(linea.id)}" data-campo="nombre"
        value="${escaparHtml(linea.nombre)}" type="text" autocomplete="off" placeholder="Ej. Monitor ACER 24&quot;">
    </div>`;
}

/** RN-49: lo que va a decir la hoja para esta linea, sin ISV si lo lleva. */
export function textoEnLaHoja(calculada) {
  if (!calculada || !Number.isFinite(calculada.subtotal)) {
    return 'Escribe cantidad y precio.';
  }
  return `En la hoja: ${dinero(calculada.precio_sin_isv)} c/u · subtotal ${dinero(calculada.subtotal)}`;
}

export function lineaCotizacion(linea, calculada) {
  const etiqueta = escaparHtml(linea.nombre || 'producto escrito a mano');
  const isv = `isv-${escaparHtml(linea.id)}`;
  return `<li class="factura__linea">
    <div class="factura__linea-cabeza">
      ${nombre(linea)}
      <button class="factura__quitar" type="button" data-quitar="${escaparHtml(linea.id)}" aria-label="Quitar ${etiqueta}">✕</button>
    </div>
    <div class="factura__campos cotizacion__campos">
      ${campo(linea, { nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'cantidad' })}
      ${campo(linea, { nombre: 'precio', etiqueta: 'Precio con ISV (L)' })}
      ${campo(linea, { nombre: 'descuento', etiqueta: 'Descuento (L)' })}
    </div>
    <label class="cotizacion__isv" for="${isv}">
      <input id="${isv}" type="checkbox" data-id="${escaparHtml(linea.id)}" data-campo="llevaIsv" ${linea.llevaIsv ? 'checked' : ''}>
      Lleva ISV (15%)
    </label>
    <p class="factura__importe" data-hoja="${escaparHtml(linea.id)}">${textoEnLaHoja(calculada)}</p>
  </li>`;
}

export function lineasCotizacion(lineas, calculadas) {
  if (lineas.length === 0) {
    return '<li class="factura__vacia">Busca un producto del inventario o agrega uno escrito a mano.</li>';
  }
  return lineas.map((linea, i) => lineaCotizacion(linea, calculadas[i])).join('');
}

/** El resumen como va a salir en la hoja (RN-49). */
export function resumenCotizacion({ subtotal, descuento, isv, total }) {
  const fila = (etiqueta, monto) => `<div><dt>${etiqueta}</dt><dd>${dinero(monto)}</dd></div>`;
  return `${fila('Subtotal', subtotal)}
    ${descuento > 0 ? fila('Descuento (sin ISV)', descuento) : ''}
    ${fila('Impuestos (15%)', isv)}
    <div class="factura__total"><dt>Total</dt><dd>${dinero(total)}</dd></div>`;
}

/**
 * RN-53: antes de abrir la factura se dice que pasa y que no.
 * @param {{ borrador: object, fuera: string[], sinDescuentoGeneral: boolean }} conversion
 */
export function textoConvertir({ borrador, fuera, sinDescuentoGeneral }, hayFacturaPendiente) {
  const cantidad = borrador.lineas.length;
  const partes = [`Se abre una factura para ${borrador.cliente.nombre || 'el cliente'} con ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'} del inventario, al precio de hoy.`];
  if (fuera.length > 0) partes.push(`No pasan porque se escribieron a mano: ${fuera.map((n) => n || 'sin nombre').join(', ')}.`);
  if (sinDescuentoGeneral) partes.push('El descuento general no pasa: en la factura el descuento va por producto.');
  if (hayFacturaPendiente) partes.push('Hay una factura a medio llenar: se reemplaza por esta.');
  return partes.join(' ');
}

export const TEXTO_RECUPERADA = 'Recuperamos la cotización que dejaste a medias.';

export function avisosCotizacion(errores) {
  const unicos = [...new Set(errores)];
  if (unicos.length === 0) {
    return '';
  }
  const items = unicos.map((error) => `<li>${escaparHtml(error)}</li>`).join('');
  return `<p class="factura__avisos-titulo">Revisa antes de imprimir</p><ul>${items}</ul>`;
}
