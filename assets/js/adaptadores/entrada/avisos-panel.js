import { marcarAvisoRevisado, verAvisosFallidos } from '../../casos-de-uso/avisos-fallidos.js';
import { listaAvisosFallidos } from './vista-avisos.js';

/**
 * Los avisos fallidos arriba del inventario (RN-45, DLQ visible). Si no se
 * pueden leer, el inventario sigue funcionando: no es critico.
 * Nunca rechaza; por eso el panel la llama con void, para que el inventario
 * cargue al mismo tiempo.
 */
export async function iniciarAvisos(lista, obtenerRepositorio) {
  async function pintar() {
    const avisos = await verAvisosFallidos(await obtenerRepositorio());
    lista.innerHTML = listaAvisosFallidos(avisos);
    lista.hidden = avisos.length === 0;
  }
  lista.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('[data-revisar]');
    if (!boton) {
      return;
    }
    boton.disabled = true;
    await marcarAvisoRevisado(await obtenerRepositorio(), boton.dataset.revisar).catch(() => null);
    await pintar().catch(() => null);
  });
  await pintar().catch(() => null);
}
