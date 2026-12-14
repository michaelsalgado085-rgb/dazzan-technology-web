import { CONFIG } from '../../config.js';
import { verInventario } from '../../casos-de-uso/gestionar-inventario.js';
import { buscarProductos } from '../../dominio/catalogo.js';
import { calcularCotizacion } from '../../dominio/cotizacion-empresa.js';
import { agregarEscrita, agregarProducto, cambiarLinea, cotizacionConAlgoEscrito, quitarLinea } from '../../dominio/lineas-cotizacion.js';
import { aNumero } from './formulario-producto.js';
import { elementosDelPanel } from './arranque-panel.js';
import { resultadosFactura } from './vista-factura.js';
import { TEXTO_RECUPERADA, lineasCotizacion, resumenCotizacion, textoEnLaHoja, avisosCotizacion } from './vista-cotizacion-empresa.js';
import { conectarAcciones } from './acciones-cotizacion.js';

/**
 * Pantalla de la cotizacion para empresas (RF-39): empresa, productos del
 * inventario o escritos a mano, descuentos y el resumen como va a salir en la
 * hoja. Los calculos los hace el dominio; aqui solo se lee y se muestra.
 */

const estado = { inventario: [], lineas: [], siguiente: 1, numero: null, fecha: null };
let el = {};
let almacen;

// Vacio es cero: el descuento es opcional.
const montoOpcional = (texto) => (texto.trim() === '' ? 0 : aNumero(texto));
const cliente = () => ({ empresa: el['cotizacion-empresa'].value, rtn: el['cotizacion-rtn'].value });

function cotizacionActual() {
  return { cliente: cliente(), lineas: estado.lineas, descuentoGeneral: montoOpcional(el['descuento-general'].value) };
}

function mostrar(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = texto === '';
}

function avisar(errores) {
  el['errores-cotizacion'].innerHTML = avisosCotizacion(errores);
  el['errores-cotizacion'].hidden = errores.length === 0;
}

// RN-53: borrador en el telefono; el numero ya tomado se conserva al reimprimir.
function guardarBorrador() {
  const borrador = { ...cotizacionActual(), descuentoGeneral: el['descuento-general'].value, numero: estado.numero, fecha: estado.fecha };
  return cotizacionConAlgoEscrito(borrador) ? almacen.guardar(borrador) : almacen.borrar();
}

function pintarResumen() {
  const actual = cotizacionActual();
  const calculo = calcularCotizacion(actual.lineas, actual.descuentoGeneral);
  el['resumen-cotizacion'].innerHTML = resumenCotizacion(calculo);
  calculo.lineas.forEach((calculada) => {
    const texto = el['lineas-cotizacion'].querySelector(`[data-hoja="${CSS.escape(calculada.id)}"]`);
    if (texto) texto.textContent = textoEnLaHoja(calculada);
  });
  void guardarBorrador();
}

function pintarLineas() {
  const calculo = calcularCotizacion(estado.lineas, cotizacionActual().descuentoGeneral);
  el['lineas-cotizacion'].innerHTML = lineasCotizacion(estado.lineas, calculo.lineas);
  pintarResumen();
}

function pintarResultados() {
  const termino = el['buscar-cotizacion'].value;
  const encontrados = termino.trim() === '' ? [] : buscarProductos(estado.inventario, termino);
  el['resultados-cotizacion'].innerHTML = resultadosFactura(encontrados);
  mostrar(el['sin-resultados-cotizacion'], termino.trim() !== '' && encontrados.length === 0 ? 'No hay productos con eso. Puedes agregarlo escrito a mano.' : '');
}

function aplicar({ lineas, aviso }) {
  estado.lineas = lineas;
  mostrar(el['aviso-lineas-cotizacion'], aviso);
  pintarLineas();
}

function elegirResultado(evento) {
  const boton = evento.target.closest('[data-id]');
  const producto = boton && estado.inventario.find((item) => String(item.id) === boton.dataset.id);
  if (producto) {
    aplicar(agregarProducto(estado.lineas, producto));
    el['buscar-cotizacion'].value = '';
    pintarResultados();
  }
}

function agregarAMano() {
  aplicar(agregarEscrita(estado.lineas, String(estado.siguiente++)));
  el['lineas-cotizacion'].querySelector('li:last-child input')?.focus();
}

const LECTORES = {
  nombre: (entrada) => entrada.value,
  cantidad: (entrada) => aNumero(entrada.value),
  precio: (entrada) => aNumero(entrada.value),
  descuento: (entrada) => montoOpcional(entrada.value),
  llevaIsv: (entrada) => entrada.checked
};

function editarLinea(evento) {
  const { id, campo } = evento.target.dataset;
  if (LECTORES[campo]) {
    estado.lineas = cambiarLinea(estado.lineas, id, { [campo]: LECTORES[campo](evento.target) });
    pintarResumen();
  }
}

function quitar(evento) {
  const boton = evento.target.closest('[data-quitar]');
  if (boton) {
    aplicar({ lineas: quitarLinea(estado.lineas, boton.dataset.quitar), aviso: '' });
  }
}

function nuevaCotizacion() {
  Object.assign(estado, { lineas: [], numero: null, fecha: null });
  el['formulario-cotizacion'].reset();
  avisar([]);
  mostrar(el['aviso-cotizacion'], '');
  pintarLineas();
  el['cotizacion-empresa'].focus();
}

function restaurar(guardado) {
  el['cotizacion-empresa'].value = guardado.cliente?.empresa ?? '';
  el['cotizacion-rtn'].value = guardado.cliente?.rtn ?? '';
  el['descuento-general'].value = guardado.descuentoGeneral ?? '';
  estado.lineas = guardado.lineas ?? [];
  estado.siguiente = estado.lineas.length + 1;
  Object.assign(estado, { numero: guardado.numero ?? null, fecha: guardado.fecha ? new Date(guardado.fecha) : null });
  mostrar(el['aviso-cotizacion'], TEXTO_RECUPERADA);
}

function conectar(obtenerServicios, almacenFactura) {
  el['buscar-cotizacion'].addEventListener('input', pintarResultados);
  el['resultados-cotizacion'].addEventListener('click', elegirResultado);
  el['agregar-a-mano'].addEventListener('click', agregarAMano);
  el['lineas-cotizacion'].addEventListener('input', editarLinea);
  el['lineas-cotizacion'].addEventListener('change', editarLinea);
  el['lineas-cotizacion'].addEventListener('click', quitar);
  el['formulario-cotizacion'].addEventListener('input', () => {
    avisar([]);
    pintarResumen();
  });
  conectarAcciones(el, { estado, cotizacionActual, avisar, obtenerServicios, almacenFactura, alDescartar: nuevaCotizacion, guardarBorrador });
}

/**
 * @param {() => Promise<object>} obtenerServicios repositorio, cotizaciones y configuracion
 * @param {{ cotizacion: object, factura: object }} almacenes borradores (RN-44, RN-53)
 */
export async function iniciarCotizacion(obtenerServicios, almacenes) {
  el = elementosDelPanel();
  almacen = almacenes.cotizacion;
  conectar(obtenerServicios, almacenes.factura);
  const guardado = await almacen.leer();
  if (guardado && cotizacionConAlgoEscrito(guardado)) {
    restaurar(guardado);
  }
  pintarLineas();
  const { repositorio } = await obtenerServicios();
  estado.inventario = await verInventario(repositorio);
  el['buscar-cotizacion'].disabled = false;
  el['buscar-cotizacion'].placeholder = 'Modelo, marca o especificación';
  el['ayuda-buscar-cotizacion'].textContent = `Hasta ${CONFIG.COTIZACION_EMPRESA.MAXIMO_LINEAS} productos, del inventario o escritos a mano.`;
}
