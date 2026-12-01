import { contactoUtilizable } from '../dominio/contacto.js';

/**
 * Caso de uso: el contacto que muestra la tienda (RF-37, ADR-004).
 *
 * Puerto que se recibe:
 * @typedef {object} RepositorioContacto
 * @property {() => Promise<object>} leer direccion, WhatsApp y enlaces
 */

/**
 * @param {RepositorioContacto} repositorio
 * @returns {Promise<object|null>} null si no llego: la tienda usa su respaldo
 */
export async function cargarContactoTienda(repositorio) {
  try {
    return contactoUtilizable(await repositorio.leer());
  } catch {
    // Sin red o con la base caida, la tienda sigue con los enlaces del HTML.
    return null;
  }
}
