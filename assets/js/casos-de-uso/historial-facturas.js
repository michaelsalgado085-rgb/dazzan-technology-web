/**
 * Casos de uso del historial de facturas (RF-28, RF-29).
 *
 * Puerto que se recibe:
 * @typedef {object} RepositorioHistorial
 * @property {(filtro: { termino?: string, desde?: number }) => Promise<object[]>} listar
 * @property {(id: string) => Promise<object>} anular
 */

/**
 * @param {RepositorioHistorial} repositorio
 * @param {{ termino?: string, desde?: number }} filtro
 */
export function verFacturas(repositorio, filtro = {}) {
  return repositorio.listar(filtro);
}

/**
 * RF-29: anular conserva el numero (RN-10), no pide motivo (RN-26) y no
 * devuelve el equipo al inventario (RN-18): eso lo hace Julio a mano. Una ya
 * anulada no se vuelve a anular; se avisa en vez de llamar a la base.
 * @param {{ id: string, anulada: boolean }} factura
 * @param {RepositorioHistorial} repositorio
 */
export async function anularFactura(factura, repositorio) {
  if (factura.anulada) {
    return { anulada: false, motivo: 'Esta factura ya estaba anulada.' };
  }
  return { anulada: true, factura: await repositorio.anular(factura.id) };
}
