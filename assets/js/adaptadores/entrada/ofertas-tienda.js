import { CONFIG } from '../../config.js';
import { hayFiltrosActivos, productosEnOferta } from '../../dominio/catalogo.js';
import { rejillaProductos } from './vista-producto.js';

/**
 * RF-17 y RN-48: la franja de ofertas, debajo del buscador. Se pinta una vez
 * con el catalogo completo y se esconde mientras el cliente busca o filtra,
 * para que los resultados queden pegados al buscador.
 */
export function crearOfertas(seccion, lista) {
  let hayOfertas = false;
  return {
    pintar(productos, enlace) {
      const ofertas = productosEnOferta(productos).slice(0, CONFIG.OFERTAS_MAXIMAS);
      lista.innerHTML = rejillaProductos(ofertas, '', enlace);
      hayOfertas = ofertas.length > 0;
    },
    mostrarSegun(estado) {
      seccion.hidden = !hayOfertas || hayFiltrosActivos(estado);
    }
  };
}
