import { CONFIG } from '../config.js';
import { erroresContacto, limpiarContacto } from './contacto.js';

/**
 * Reglas de los datos del negocio que salen en la factura y en la cotizacion
 * para empresas (RF-30, RN-40, RN-54).
 * Recibe lo que se escribio en el formulario y devuelve datos limpios o la
 * lista de errores; no sabe de pantallas ni de Supabase.
 */

const OBLIGATORIOS = Object.freeze([
  ['razonSocial', 'Escribe la razón social.'],
  ['nombreComercial', 'Escribe el nombre comercial.'],
  ['direccion', 'Escribe la dirección.'],
  ['telefono', 'Escribe el teléfono.']
]);
const OPCIONALES = Object.freeze(['correo']);

const texto = (valor) => String(valor ?? '').trim();

/**
 * Deja los datos como se guardan: sin espacios de mas y el RTN solo con
 * digitos, asi "0501-9024-076200" y "05019024076200" son lo mismo.
 */
export function limpiarDatosNegocio(formulario) {
  const limpios = {};
  for (const [campo] of OBLIGATORIOS) {
    limpios[campo] = texto(formulario[campo]);
  }
  for (const campo of OPCIONALES) {
    limpios[campo] = texto(formulario[campo]);
  }
  Object.assign(limpios, limpiarContacto(formulario));
  limpios.rtn = texto(formulario.rtn).replace(/\D/g, '');
  limpios.proximaFactura = Number(texto(formulario.proximaFactura));
  limpios.proximaCotizacion = Number(texto(formulario.proximaCotizacion));
  return limpios;
}

function erroresDelNumero(nuevo, actual) {
  if (!Number.isInteger(nuevo) || nuevo < 1) {
    return ['El número de la próxima factura debe ser un número entero.'];
  }
  // Bajarlo podria repetir el numero de una factura ya emitida (RN-10).
  if (nuevo < actual) {
    return [`El número de la próxima factura solo puede subir: no puede ser menor que ${actual}.`];
  }
  return [];
}

// RN-54: Julio decide desde que numero siguen las cotizaciones. Puede bajarlo
// (no son documentos fiscales y no se guardan, ADR-007); la pantalla avisa.
function erroresDeCotizacion(numero) {
  return Number.isInteger(numero) && numero >= 1 ? [] : ['El número de la próxima cotización debe ser un número entero de 1 o más.'];
}

/**
 * @param {object} limpios lo que devuelve limpiarDatosNegocio
 * @param {number} proximaActual el numero guardado ahora
 * @returns {string[]} vacio si todo esta bien
 */
export function erroresDatosNegocio(limpios, proximaActual, digitosRtn = CONFIG.RTN_DIGITOS) {
  const errores = OBLIGATORIOS.filter(([campo]) => limpios[campo] === '').map(([, mensaje]) => mensaje);
  if (limpios.rtn !== '' && limpios.rtn.length !== digitosRtn) {
    errores.push(`El RTN lleva ${digitosRtn} dígitos; tiene ${limpios.rtn.length}.`);
  }
  return [
    ...errores,
    ...erroresContacto(limpios),
    ...erroresDelNumero(limpios.proximaFactura, proximaActual),
    ...erroresDeCotizacion(limpios.proximaCotizacion)
  ];
}

/**
 * Solo lo que cambio. Asi guardar sin tocar el numero no lo reescribe: si
 * mientras tanto se emitio otra factura, no se pisa el numero que ya avanzo.
 */
export function cambiosDatosNegocio(antes, despues) {
  return Object.fromEntries(Object.entries(despues).filter(([campo, valor]) => antes[campo] !== valor));
}
