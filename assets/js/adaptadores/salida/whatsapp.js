import { CONFIG } from '../../config.js';
import { formatearMoneda, formatearTelefono } from '../../utils.js';
import { calcularTotal, importeLinea } from '../../dominio/cotizacion.js';

/**
 * Adaptador de salida hacia WhatsApp. El dominio decide que lleva la lista y
 * cuanto suma; este archivo solo lo traduce al formato de un chat. Si el
 * negocio cambia de canal, se cambia este adaptador y el dominio no se toca.
 */

// Empieza con el respaldo de config y cambia cuando llega el de la base
// (ADR-004). Los modulos se cargan una sola vez, asi la tienda entera usa
// el mismo numero.
let numeroCompleto = CONFIG.WHATSAPP;

/** @param {string} numero los 8 digitos que guardo Julio en el panel */
export function usarNumeroWhatsApp(numero) {
  numeroCompleto = `${CONFIG.CONTACTO.CODIGO_PAIS}${numero}`;
}

/** Un enlace ya pintado con el numero viejo, con el numero nuevo. */
export function cambiarNumeroDelEnlace(enlace, numero) {
  return enlace.replace(/^https:\/\/wa\.me\/\d+/, `https://wa.me/${CONFIG.CONTACTO.CODIGO_PAIS}${numero}`);
}

/** "+504 3180-7243", como se lee en la pagina. */
export function telefonoVisible(numero) {
  return `+${CONFIG.CONTACTO.CODIGO_PAIS} ${formatearTelefono(numero)}`;
}

/**
 * Texto del mensaje a partir de la cotizacion.
 */
export function construirMensaje(lineas) {
  if (lineas.length === 0) {
    return '';
  }
  const detalle = lineas
    .map(
      (linea) => `- ${linea.nombre} x${linea.cantidad}: ${formatearMoneda(importeLinea(linea))}`
    )
    .join('\n');
  const total = formatearMoneda(calcularTotal(lineas));
  return `Hola, me interesan estos productos:\n${detalle}\n\nTotal estimado: ${total}`;
}

/**
 * Enlace de WhatsApp con el mensaje ya codificado.
 */
export function enlaceWhatsApp(lineas) {
  const mensaje = construirMensaje(lineas);
  return `https://wa.me/${numeroCompleto}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * RF-12: enlace para preguntar por un producto con el modelo ya escrito.
 */
export function enlaceConsulta(producto) {
  const mensaje = `Hola, me interesa ${producto.marca} ${producto.nombre} (${formatearMoneda(producto.precio)}). ¿Está disponible?`;
  return `https://wa.me/${numeroCompleto}?text=${encodeURIComponent(mensaje)}`;
}
