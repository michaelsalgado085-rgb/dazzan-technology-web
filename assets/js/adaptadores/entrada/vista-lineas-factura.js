import { escaparHtml, formatearMoneda } from '../../utils.js';
import { importeLineaFactura } from '../../dominio/factura.js';

/**
 * Plantillas de las lineas de la factura (RF-24, RN-56): las del inventario y
 * las escritas a mano. Reciben datos y devuelven HTML, por eso se pueden
 * probar. Separadas de vista-factura.js para que cada archivo tenga una sola
 * responsabilidad.
 */

// Un numero a medio escribir (NaN) se muestra vacio, no como "NaN".
function valorDeCampo(numero) {
  return Number.isFinite(numero) ? numero : '';
}

function importeVisible(linea) {
  const importe = importeLineaFactura(linea);
  return Number.isFinite(importe) ? formatearMoneda(importe) : '—';
}

const CAMPOS_DE_TEXTO = new Set(['numeroSerie', 'marca', 'descripcion', 'detalle']);

function campoLinea(linea, { campo, etiqueta, atributos }) {
  const id = `${campo}-${escaparHtml(linea.productoId)}`;
  const valor = CAMPOS_DE_TEXTO.has(campo) ? escaparHtml(linea[campo]) : valorDeCampo(linea[campo]);
  return `<div class="campo">
        <label class="campo__etiqueta" for="${id}">${etiqueta}</label>
        <input class="campo__entrada" id="${id}" data-id="${escaparHtml(linea.productoId)}"
          data-campo="${campo}" value="${valor}" ${atributos}>
      </div>`;
}

const TEXTO_LIBRE = 'type="text" autocomplete="off"';

// RN-56: lo que en una linea del inventario sale del producto, aqui lo escribe Julio.
function lineaAMano(linea) {
  const id = escaparHtml(linea.productoId);
  return `<li class="factura__linea factura__linea--a-mano">
    <div class="factura__linea-cabeza">
      <strong>Producto escrito a mano</strong>
      <button class="factura__quitar" type="button" data-quitar="${id}"
        aria-label="Quitar el producto escrito a mano">✕</button>
    </div>
    <div class="factura__campos">
      ${campoLinea(linea, { campo: 'marca', etiqueta: 'Marca', atributos: TEXTO_LIBRE })}
      ${campoLinea(linea, { campo: 'descripcion', etiqueta: 'Modelo', atributos: TEXTO_LIBRE })}
    </div>
    ${campoLinea(linea, { campo: 'detalle', etiqueta: 'Especificaciones', atributos: `${TEXTO_LIBRE} placeholder="Procesador · memoria · disco"` })}
    <div class="factura__campos">
      ${campoLinea(linea, { campo: 'precio', etiqueta: 'Precio (L)', atributos: 'type="text" inputmode="decimal"' })}
      ${campoLinea(linea, { campo: 'cantidad', etiqueta: 'Cantidad', atributos: 'type="number" inputmode="numeric" min="1" step="1"' })}
    </div>
    <div class="factura__campos">
      ${campoLinea(linea, { campo: 'descuento', etiqueta: 'Descuento (L)', atributos: 'type="text" inputmode="decimal"' })}
      ${campoLinea(linea, { campo: 'numeroSerie', etiqueta: 'Número de serie (opcional)', atributos: TEXTO_LIBRE })}
    </div>
    <p class="factura__importe">Importe <strong data-importe="${id}">${importeVisible(linea)}</strong></p>
  </li>`;
}

export function lineaFactura(linea) {
  if (linea.aMano) {
    return lineaAMano(linea);
  }
  const nombre = escaparHtml(linea.descripcion);
  return `<li class="factura__linea">
    <div class="factura__linea-cabeza">
      <span><strong>${nombre}</strong> <span class="factura__marca">${escaparHtml(linea.marca)}</span></span>
      <button class="factura__quitar" type="button" data-quitar="${escaparHtml(linea.productoId)}"
        aria-label="Quitar ${nombre}">✕</button>
    </div>
    <p class="factura__precio">${formatearMoneda(linea.precio)} c/u · hay ${linea.existencias}</p>
    <div class="factura__campos">
      ${campoLinea(linea, { campo: 'cantidad', etiqueta: 'Cantidad', atributos: `type="number" inputmode="numeric" min="1" max="${linea.existencias}" step="1"` })}
      ${campoLinea(linea, { campo: 'descuento', etiqueta: 'Descuento (L)', atributos: 'type="text" inputmode="decimal"' })}
    </div>
    ${campoLinea(linea, { campo: 'numeroSerie', etiqueta: 'Número de serie (opcional)', atributos: 'type="text" autocomplete="off"' })}
    <p class="factura__importe">Importe <strong data-importe="${escaparHtml(linea.productoId)}">${importeVisible(linea)}</strong></p>
  </li>`;
}

export function lineasFactura(lineas) {
  if (lineas.length === 0) {
    return '<li class="factura__vacia">Busca un producto arriba para agregarlo.</li>';
  }
  return lineas.map(lineaFactura).join('');
}

export { importeVisible };
