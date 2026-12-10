import { CONFIG } from '../../config.js';
import { anularFactura, verFacturas } from '../../casos-de-uso/historial-facturas.js';
import { elementosDelPanel } from './arranque-panel.js';
import { detalleHistorial, listaHistorial, textoConfirmarAnular } from './vista-historial.js';

/**
 * Pantalla del historial (RF-28, RF-29): buscar facturas por numero o
 * cliente, abrir una para reimprimirla o anularla. Imprimir lo hace
 * impresion-factura.js, que escucha la factura elegida.
 */

const estado = { facturas: [], termino: '', elegida: null };
let el = {};

function mostrar(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = texto === '';
}

async function cargar(obtenerServicios, { siguientes = false } = {}) {
  const desde = siguientes ? estado.facturas.length : 0;
  try {
    const { facturas } = await obtenerServicios();
    const nuevas = await verFacturas(facturas, { termino: estado.termino, desde });
    estado.facturas = siguientes ? [...estado.facturas, ...nuevas] : nuevas;
    el['lista-facturas'].innerHTML = listaHistorial(estado.facturas, estado.termino);
    el['ver-mas'].hidden = nuevas.length < CONFIG.FACTURAS_POR_PAGINA;
    mostrar(el['aviso-historial'], '');
  } catch {
    mostrar(el['aviso-historial'], 'No se pudieron cargar las facturas. Revisa tu internet e intenta de nuevo.');
  }
}

// Avisa a la impresion cual factura esta abierta: al cambiar de factura o al
// anularla, la proxima impresion sale con sus datos de ese momento.
function elegir(factura) {
  estado.elegida = factura;
  el['resumen-factura'].innerHTML = detalleHistorial(factura);
  el['anular-factura'].hidden = factura.anulada;
  el['confirmar-anular'].hidden = true;
  mostrar(el['aviso-detalle'], '');
  el['detalle-factura'].dispatchEvent(new CustomEvent('factura-emitida', { detail: factura }));
}

function abrir(evento) {
  const boton = evento.target.closest('[data-id]');
  const factura = boton && estado.facturas.find((item) => item.id === boton.dataset.id);
  if (factura) {
    elegir(factura);
    el['vista-historial'].hidden = true;
    el['detalle-factura'].hidden = false;
    el['volver-historial'].focus();
  }
}

function volver() {
  el['detalle-factura'].hidden = true;
  el['vista-historial'].hidden = false;
  el['lista-facturas'].innerHTML = listaHistorial(estado.facturas, estado.termino);
}

async function anular(obtenerServicios) {
  el['confirmar-anular'].hidden = true;
  try {
    const { facturas } = await obtenerServicios();
    const resultado = await anularFactura(estado.elegida, facturas);
    if (!resultado.anulada) {
      mostrar(el['aviso-detalle'], resultado.motivo);
      return;
    }
    estado.facturas = estado.facturas.map((item) => (item.id === resultado.factura.id ? resultado.factura : item));
    elegir(resultado.factura);
    mostrar(el['aviso-detalle'], 'Factura anulada. Su número no se vuelve a usar.');
  } catch (error) {
    mostrar(el['aviso-detalle'], error.codigo === 'regla' ? error.message : 'No se pudo anular. Revisa tu internet e intenta de nuevo.');
  }
}

function conectar(obtenerServicios) {
  el['buscar-facturas'].addEventListener('submit', (evento) => {
    evento.preventDefault();
    estado.termino = el['termino-factura'].value;
    void cargar(obtenerServicios);
  });
  el['ver-mas'].addEventListener('click', () => cargar(obtenerServicios, { siguientes: true }));
  el['lista-facturas'].addEventListener('click', abrir);
  el['volver-historial'].addEventListener('click', volver);
  el['anular-factura'].addEventListener('click', () => {
    el['texto-confirmar-anular'].textContent = textoConfirmarAnular(estado.elegida);
    el['confirmar-anular'].hidden = false;
  });
  el['no-anular'].addEventListener('click', () => {
    el['confirmar-anular'].hidden = true;
  });
  el['si-anular'].addEventListener('click', () => anular(obtenerServicios));
}

export async function iniciarHistorial(obtenerServicios) {
  el = elementosDelPanel();
  conectar(obtenerServicios);
  await cargar(obtenerServicios);
}
