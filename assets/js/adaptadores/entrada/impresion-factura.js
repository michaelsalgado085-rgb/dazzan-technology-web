import { prepararImpresion } from '../../casos-de-uso/imprimir-factura.js';
import { hojaFactura, hojaGarantia } from './vista-impresion.js';

/**
 * Botones "Imprimir factura" e "Imprimir garantía" (RF-26). Son dos acciones
 * separadas porque la impresora del local imprime una cara por vez: se
 * imprime el frente, se voltea la hoja y se imprime el reverso (RN-15).
 */

// El logo tiene que estar cargado antes de abrir el dialogo de impresion; si
// no, Safari imprime la hoja sin el.
async function esperarImagenes(hoja) {
  await Promise.all([...hoja.querySelectorAll('img')].map((imagen) => imagen.decode().catch(() => {})));
}

async function imprimir(hoja, html) {
  hoja.innerHTML = html;
  await esperarImagenes(hoja);
  window.print();
}

function avisoEn(elemento) {
  return (texto) => {
    elemento.textContent = texto;
    elemento.hidden = texto === '';
  };
}

/**
 * Escucha la factura emitida (evento "factura-emitida" de la pantalla) y
 * prepara la impresion de esa factura. Asi la pantalla de factura no sabe
 * nada de imprimir.
 * @param {object} partes
 * @param {HTMLElement} partes.hoja donde se arma lo que se imprime
 * @param {HTMLElement} partes.zona la seccion de factura emitida, con sus botones
 * @param {() => Promise<object>} partes.obtenerServicios
 */
export function conectarImpresion({ hoja, zona, obtenerServicios }) {
  const botonFactura = zona.querySelector('#imprimir-factura');
  const avisar = avisoEn(zona.querySelector('#aviso-impresion'));
  let emitida = null;
  let documento = null;

  // Una factura nueva no puede reimprimir la anterior por error.
  zona.addEventListener('factura-emitida', (evento) => {
    emitida = evento.detail;
    documento = null;
    hoja.innerHTML = '';
    avisar('');
  });
  botonFactura.addEventListener('click', async () => {
    botonFactura.disabled = true;
    try {
      documento ??= await prepararImpresion(emitida.id, await obtenerServicios());
      avisar('');
      await imprimir(hoja, hojaFactura(documento));
    } catch {
      avisar('No se pudo preparar la factura para imprimir. Revisa tu internet e intenta de nuevo.');
    } finally {
      botonFactura.disabled = false;
    }
  });
  zona.querySelector('#imprimir-garantia').addEventListener('click', () => imprimir(hoja, hojaGarantia()));
}
