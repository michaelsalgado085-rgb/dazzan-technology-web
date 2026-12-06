import { escaparHtml } from '../../utils.js';

/**
 * HTML de los avisos fallidos en el inventario (RN-45). Funcion pura.
 */
export function listaAvisosFallidos(avisos) {
  return avisos
    .map(
      ({ id, producto }) => `<li class="avisos-fallidos__item">
  <span>No pudimos avisarte por correo que se agotó <strong>${escaparHtml(producto)}</strong>.</span>
  <button class="panel__secundario" type="button" data-revisar="${escaparHtml(id)}"
    aria-label="Entendido: ${escaparHtml(producto)}">Entendido</button>
</li>`
    )
    .join('');
}
