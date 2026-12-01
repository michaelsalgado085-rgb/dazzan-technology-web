import { CONFIG } from './config.js';

/**
 * Formatea un valor numerico como moneda local.
 */
export function formatearMoneda(valor) {
  if (typeof valor !== 'number' || Number.isNaN(valor)) {
    throw new TypeError('formatearMoneda espera un numero valido');
  }
  return new Intl.NumberFormat(CONFIG.MONEDA_LOCALE, {
    style: 'currency',
    currency: CONFIG.MONEDA_CODIGO,
    minimumFractionDigits: 2
  }).format(valor);
}

/**
 * Redondea a dos decimales evitando errores de punto flotante.
 */
export function redondearDosDecimales(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/**
 * Escapa caracteres peligrosos antes de inyectar texto al DOM.
 */
export function escaparHtml(texto) {
  const reemplazos = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(texto).replace(/[&<>"']/g, (caracter) => reemplazos[caracter]);
}

/**
 * Normaliza texto para busquedas: minusculas y sin tildes.
 */
export function normalizarTexto(texto) {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * "31807243" -> "3180-7243", como se escribe un numero en Honduras. Lo que no
 * tiene 8 digitos se deja como esta.
 */
export function formatearTelefono(numero) {
  const mitad = CONFIG.CONTACTO.DIGITOS_TELEFONO / 2;
  const telefonoCompleto = new RegExp(`^\\d{${CONFIG.CONTACTO.DIGITOS_TELEFONO}}$`);
  return telefonoCompleto.test(numero) ? `${numero.slice(0, mitad)}-${numero.slice(mitad)}` : numero;
}
