import { CONFIG } from '../config.js';

/**
 * Reglas del contacto de la tienda (RN-41, ADR-004): el numero de WhatsApp y
 * los enlaces de "Como llegar" y las redes. Se usan dos veces: en el panel
 * antes de guardar y en la tienda antes de poner un dato en un boton.
 */

const NOMBRES = Object.freeze({
  enlaceMapa: '"Cómo llegar"',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook'
});
const OBLIGATORIOS = Object.freeze(['enlaceMapa']);

const texto = (valor) => String(valor ?? '').trim();

/**
 * Solo los 8 digitos: acepta "3180-7243", "+504 3180 7243" o "50431807243".
 */
export function limpiarWhatsapp(valor, reglas = CONFIG.CONTACTO) {
  const digitos = texto(valor).replace(/\D/g, '');
  const conPais = digitos.length === reglas.CODIGO_PAIS.length + reglas.DIGITOS_TELEFONO;
  return conPais && digitos.startsWith(reglas.CODIGO_PAIS) ? digitos.slice(reglas.CODIGO_PAIS.length) : digitos;
}

export function limpiarContacto(formulario) {
  const limpios = { whatsapp: limpiarWhatsapp(formulario.whatsapp) };
  for (const campo of Object.keys(NOMBRES)) {
    limpios[campo] = texto(formulario[campo]);
  }
  return limpios;
}

export function whatsappValido(numero, reglas = CONFIG.CONTACTO) {
  return new RegExp(`^\\d{${reglas.DIGITOS_TELEFONO}}$`).test(numero);
}

/** Un enlace sirve si empieza como los de esa red y no tiene espacios. */
export function enlaceValido(campo, enlace, enlaces = CONFIG.CONTACTO.ENLACES) {
  return !/\s/.test(enlace) && enlaces[campo].some((inicio) => enlace.startsWith(inicio));
}

function errorDeEnlace(campo, enlace) {
  if (enlace === '') {
    return OBLIGATORIOS.includes(campo) ? `Pega el link de ${NOMBRES[campo]}.` : null;
  }
  const ejemplo = CONFIG.CONTACTO.ENLACES[campo][0];
  return enlaceValido(campo, enlace) ? null : `El link de ${NOMBRES[campo]} debe empezar con ${ejemplo}`;
}

/** @returns {string[]} vacio si todo esta bien */
export function erroresContacto(limpios, reglas = CONFIG.CONTACTO) {
  const errores = [];
  if (!whatsappValido(limpios.whatsapp, reglas)) {
    errores.push(`El WhatsApp lleva ${reglas.DIGITOS_TELEFONO} dígitos; tiene ${limpios.whatsapp.length}.`);
  }
  const deEnlaces = Object.keys(NOMBRES).map((campo) => errorDeEnlace(campo, limpios[campo]));
  return [...errores, ...deEnlaces.filter(Boolean)];
}

function enlaceUtilizable(campo, enlace) {
  if (enlace === '' && !OBLIGATORIOS.includes(campo)) {
    return '';
  }
  return enlaceValido(campo, enlace) ? enlace : null;
}

/**
 * Lo que la tienda puede usar de lo que llego de la base:
 * - el dato, si cumple las reglas;
 * - '' si una red opcional se dejo vacia: la tienda oculta ese boton;
 * - null si falta o no cumple: la tienda deja su enlace de respaldo.
 */
export function contactoUtilizable(contacto) {
  const limpios = limpiarContacto(contacto);
  const utilizable = { direccion: texto(contacto.direccion) || null };
  utilizable.whatsapp = whatsappValido(limpios.whatsapp) ? limpios.whatsapp : null;
  for (const campo of Object.keys(NOMBRES)) {
    utilizable[campo] = enlaceUtilizable(campo, limpios[campo]);
  }
  return utilizable;
}
