import { guardarDatosNegocio, leerDatosNegocio, revisarDatosNegocio } from '../../casos-de-uso/datos-negocio.js';
import { elementosDelPanel } from './arranque-panel.js';
import { textoAyudaCotizacion, textoAyudaProxima, textoConfirmarNegocio, valoresDelFormulario } from './vista-negocio.js';

/**
 * Pantalla de los datos del negocio (RF-30, RN-40): llena el formulario,
 * revisa las reglas, pregunta antes de guardar y guarda solo lo que cambio.
 */

const estado = { actuales: null, cambios: {} };
let el = {};

function mostrar(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = texto === '';
}

function llenar(negocio) {
  estado.actuales = negocio;
  const formulario = el['formulario-negocio'];
  for (const [campo, valor] of Object.entries(valoresDelFormulario(negocio))) {
    formulario.elements.namedItem(campo).value = valor;
  }
  el['negocio-proxima'].min = String(negocio.proximaFactura);
  mostrar(el['ayuda-proxima'], textoAyudaProxima(negocio.proximaFactura));
  mostrar(el['ayuda-proxima-cotizacion'], textoAyudaCotizacion(negocio.proximaCotizacion));
}

function revisar(evento) {
  evento.preventDefault();
  mostrar(el['aviso-negocio'], '');
  const formulario = Object.fromEntries(new FormData(el['formulario-negocio']));
  const { errores, cambios } = revisarDatosNegocio(estado.actuales, formulario);
  mostrar(el['errores-negocio'], errores.join(' '));
  estado.cambios = cambios;
  el['confirmar-negocio'].hidden = errores.length > 0;
  if (errores.length === 0) {
    const correoFinal = 'correo' in cambios ? cambios.correo : estado.actuales.correo;
    el['texto-confirmar-negocio'].textContent = textoConfirmarNegocio(cambios, correoFinal !== '', estado.actuales.proximaCotizacion);
    el['si-guardar'].focus();
  }
}

async function guardar(obtenerRepositorio) {
  el['confirmar-negocio'].hidden = true;
  try {
    llenar(await guardarDatosNegocio(await obtenerRepositorio(), estado.cambios));
    mostrar(el['aviso-negocio'], 'Datos guardados. Las facturas, las cotizaciones que siguen y la tienda ya los usan.');
  } catch (error) {
    mostrar(el['errores-negocio'], error.codigo === 'regla' ? error.message : 'No se pudo guardar. Revisa tu internet e intenta de nuevo.');
  }
}

export async function iniciarNegocio(obtenerRepositorio) {
  el = elementosDelPanel();
  llenar(await leerDatosNegocio(await obtenerRepositorio()));
  el['formulario-negocio'].addEventListener('submit', revisar);
  el['si-guardar'].addEventListener('click', () => guardar(obtenerRepositorio));
  el['no-guardar'].addEventListener('click', () => {
    el['confirmar-negocio'].hidden = true;
  });
}
