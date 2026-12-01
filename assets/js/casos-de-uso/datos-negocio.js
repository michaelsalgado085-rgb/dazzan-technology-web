import { cambiosDatosNegocio, erroresDatosNegocio, limpiarDatosNegocio } from '../dominio/datos-negocio.js';

/**
 * Casos de uso de los datos del negocio (RF-30).
 *
 * Puerto que se recibe:
 * @typedef {object} RepositorioNegocio
 * @property {() => Promise<object>} leerParaEditar los datos y el numero de la proxima factura
 * @property {(cambios: object) => Promise<object>} actualizar guarda solo lo que cambio
 */

/** @param {RepositorioNegocio} repositorio */
export function leerDatosNegocio(repositorio) {
  return repositorio.leerParaEditar();
}

/**
 * Antes de preguntar "¿guardar?": revisa las reglas y dice que cambio. Asi la
 * confirmacion nombra lo que se va a cambiar y no se pregunta por nada.
 * @returns {{ errores: string[], cambios: object }}
 */
export function revisarDatosNegocio(actuales, formulario) {
  const datos = limpiarDatosNegocio(formulario);
  const errores = erroresDatosNegocio(datos, actuales.proximaFactura);
  if (errores.length > 0) {
    return { errores, cambios: {} };
  }
  const cambios = cambiosDatosNegocio(actuales, datos);
  return { errores: Object.keys(cambios).length === 0 ? ['No cambiaste ningún dato.'] : [], cambios };
}

/**
 * @param {RepositorioNegocio} repositorio
 * @param {object} cambios lo que devolvio revisarDatosNegocio
 */
export function guardarDatosNegocio(repositorio, cambios) {
  return repositorio.actualizar(cambios);
}
