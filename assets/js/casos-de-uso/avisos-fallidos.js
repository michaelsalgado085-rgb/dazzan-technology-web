/**
 * Casos de uso de los avisos que no se pudieron enviar (RN-45): se muestran
 * en el inventario hasta que Julio toca "Entendido". Nunca desaparecen solos.
 *
 * Puerto que se recibe:
 * @typedef {object} RepositorioAvisos
 * @property {() => Promise<{ id: string, producto: string }[]>} fallidos
 * @property {(id: string) => Promise<void>} revisar
 */

/** @param {RepositorioAvisos} repositorio */
export function verAvisosFallidos(repositorio) {
  return repositorio.fallidos();
}

/**
 * @param {RepositorioAvisos} repositorio
 * @param {string} id
 */
export function marcarAvisoRevisado(repositorio, id) {
  return repositorio.revisar(id);
}
