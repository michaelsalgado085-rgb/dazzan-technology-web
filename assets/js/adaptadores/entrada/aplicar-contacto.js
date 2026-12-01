import { cambiarNumeroDelEnlace, telefonoVisible, usarNumeroWhatsApp } from '../salida/whatsapp.js';

/**
 * Pone en la pagina el contacto que llego de la base (ADR-004). Solo cambia
 * lo que llego valido; lo demas se queda con el enlace escrito en el HTML.
 */

const REDES = Object.freeze(['enlaceMapa', 'instagram', 'tiktok', 'facebook']);

function aplicarWhatsapp(raiz, numero) {
  // Primero el numero del modulo: lo que se pinte despues ya sale bien.
  usarNumeroWhatsApp(numero);
  for (const enlace of raiz.querySelectorAll('a[href^="https://wa.me/"]')) {
    enlace.setAttribute('href', cambiarNumeroDelEnlace(enlace.getAttribute('href'), numero));
  }
  for (const nodo of raiz.querySelectorAll('[data-contacto="telefono"]')) {
    nodo.textContent = telefonoVisible(numero);
  }
}

function aplicarRed(raiz, campo, enlace) {
  for (const nodo of raiz.querySelectorAll(`[data-contacto="${campo}"]`)) {
    if (enlace === '') {
      nodo.hidden = true;
    } else if (enlace) {
      nodo.setAttribute('href', enlace);
    }
  }
}

export function aplicarContacto(raiz, contacto) {
  if (contacto.whatsapp) {
    aplicarWhatsapp(raiz, contacto.whatsapp);
  }
  if (contacto.direccion) {
    for (const nodo of raiz.querySelectorAll('[data-contacto="direccion"]')) {
      nodo.textContent = contacto.direccion;
    }
  }
  for (const campo of REDES) {
    aplicarRed(raiz, campo, contacto[campo]);
  }
}
