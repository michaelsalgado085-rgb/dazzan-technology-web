import { emitirFactura } from '../../casos-de-uso/emitir-factura.js';
import { erroresDeFactura } from '../../dominio/factura.js';
import { mensajeDeError, textoConfirmar } from './vista-factura.js';

/**
 * Los botones de emitir la factura: revisar, preguntar y enviar. Va aparte
 * de pantalla-factura.js para que cada archivo tenga una sola tarea.
 *
 * @param {object} el los elementos de la pagina
 * @param {object} pantalla lo que la pantalla sabe hacer:
 *   facturaActual(), total(), avisar(errores), alEmitir(factura, servicios)
 *   y obtenerServicios()
 */
export function conectarEmision(el, pantalla) {
  // Emitir gasta un numero y descuenta existencias: se confirma antes.
  el['formulario-factura'].addEventListener('submit', (evento) => {
    evento.preventDefault();
    const errores = erroresDeFactura(pantalla.facturaActual());
    pantalla.avisar(errores);
    if (errores.length === 0) {
      el['texto-confirmar-factura'].textContent = textoConfirmar(el['cliente-nombre'].value, pantalla.total());
      el['confirmar-factura'].hidden = false;
    }
  });
  el['no-emitir'].addEventListener('click', () => {
    el['confirmar-factura'].hidden = true;
  });
  el['si-emitir'].addEventListener('click', () => emitir(el, pantalla));
}

function ocupado(boton, enviando) {
  boton.disabled = enviando;
  boton.textContent = enviando ? 'Emitiendo…' : 'Emitir factura';
}

async function emitir(el, pantalla) {
  el['confirmar-factura'].hidden = true;
  ocupado(el['emitir-factura'], true);
  try {
    const servicios = await pantalla.obtenerServicios();
    const resultado = await emitirFactura(pantalla.facturaActual(), servicios.facturas);
    if (resultado.emitida) {
      await pantalla.alEmitir(resultado.factura, servicios);
    } else {
      pantalla.avisar(resultado.errores);
    }
  } catch (error) {
    pantalla.avisar([mensajeDeError(error)]);
  } finally {
    ocupado(el['emitir-factura'], false);
  }
}
