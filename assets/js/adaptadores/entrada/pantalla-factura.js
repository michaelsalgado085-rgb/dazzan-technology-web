import { verInventario } from '../../casos-de-uso/gestionar-inventario.js';
import {
  agregarALaFactura,
  agregarAMano,
  cambiarLinea,
  productosFacturables,
  quitarDeLaFactura
} from '../../dominio/armar-factura.js';
import { totalesFactura } from '../../dominio/factura.js';
import { aNumero } from './formulario-producto.js';
import { elementosDelPanel } from './arranque-panel.js';
import { crearPagosFactura } from './pagos-factura.js';
import { conectarDescarte, crearBorradorFactura } from './borrador-factura-panel.js';
import { conectarEmision } from './emision-factura.js';
import {
  avisosFactura,
  importeVisible,
  lineasFactura,
  resultadosFactura,
  resumenTotales,
  textoBorradorRecuperado,
  textoEmitida
} from './vista-factura.js';

/**
 * Pantalla para emitir una factura (RF-24, RF-25, RF-27): buscar productos,
 * cliente, descuentos y pagos. Las reglas las decide el dominio y la base
 * guarda todo junto; esta pantalla solo lee lo escrito y lo muestra.
 */

// RN-43: una clave por factura. Se repite en cada reintento de la misma
// factura y cambia solo al empezar otra.
const estado = { inventario: [], lineas: [], clave: crypto.randomUUID() };
let el = {};
let pagos;
let borrador;

// Vacio es cero: el descuento es opcional. Escrito, tiene que ser numero.
function montoOpcional(texto) {
  return texto.trim() === '' ? 0 : aNumero(texto);
}

// RN-13: el negocio solo rebaja por producto; no hay descuento sobre el total.
function totales() {
  return totalesFactura({ lineas: estado.lineas, descuentoAdicional: 0 });
}

const cliente = () => ({ nombre: el['cliente-nombre'].value, identificacion: el['cliente-identificacion'].value });

function facturaActual() {
  const { total, descuentoAdicional } = totales();
  return { cliente: cliente(), lineas: estado.lineas, descuentoAdicional, pagos: pagos.pagos(total), clave: estado.clave };
}

// RN-44: la factura como esta en pantalla, en forma de borrador.
const borradorActual = () => ({ clave: estado.clave, cliente: cliente(), lineas: estado.lineas, pagos: pagos.escritos() });

function mostrar(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = texto === '';
}

function avisar(errores) {
  el['errores-factura'].innerHTML = avisosFactura(errores);
  el['errores-factura'].hidden = errores.length === 0;
}

function pintarTotales() {
  const calculados = totales();
  el['totales-factura'].innerHTML = resumenTotales(calculados);
  for (const linea of estado.lineas) {
    const importe = el['lineas-factura'].querySelector(`[data-importe="${CSS.escape(linea.productoId)}"]`);
    if (importe) {
      importe.textContent = importeVisible(linea);
    }
  }
  pagos.pintar(calculados.total);
  borrador?.guardar();
}

function pintarLineas() {
  el['lineas-factura'].innerHTML = lineasFactura(estado.lineas);
  pintarTotales();
}

function pintarResultados() {
  const termino = el['buscar-producto'].value;
  const encontrados = termino.trim() === '' ? [] : productosFacturables(estado.inventario, termino);
  el['resultados-factura'].innerHTML = resultadosFactura(encontrados);
  mostrar(el['sin-resultados'], termino.trim() !== '' && encontrados.length === 0 ? 'No hay productos disponibles con eso.' : '');
}

function agregar(producto) {
  const { lineas, aviso } = agregarALaFactura(estado.lineas, producto);
  estado.lineas = lineas;
  mostrar(el['aviso-lineas'], aviso);
  el['buscar-producto'].value = '';
  pintarResultados();
  pintarLineas();
}

function elegirResultado(evento) {
  const boton = evento.target.closest('[data-id]');
  const producto = boton && estado.inventario.find((item) => String(item.id) === boton.dataset.id);
  if (producto) {
    agregar(producto);
  }
}

// Como se lee cada campo de una linea; lo demas es texto tal cual.
const LECTORES = { cantidad: aNumero, precio: aNumero, descuento: montoOpcional };

function editarLinea(evento) {
  const { id, campo } = evento.target.dataset;
  if (!campo) {
    return;
  }
  const texto = evento.target.value;
  const valor = (LECTORES[campo] ?? String)(texto);
  estado.lineas = cambiarLinea(estado.lineas, id, { [campo]: valor });
  pintarTotales();
}

// RN-56: el producto que no esta en el inventario se escribe ahi mismo.
function agregarEscrito() {
  estado.lineas = agregarAMano(estado.lineas);
  pintarLineas();
  el['lineas-factura'].querySelector('.factura__linea--a-mano:last-child [data-campo="marca"]')?.focus();
}

function quitarLinea(evento) {
  const boton = evento.target.closest('[data-quitar]');
  if (boton) {
    estado.lineas = quitarDeLaFactura(estado.lineas, boton.dataset.quitar);
    mostrar(el['aviso-lineas'], '');
    pintarLineas();
  }
}

// Despues de emitir: mostrar la factura, borrar el borrador y refrescar
// existencias para la siguiente.
async function alEmitir(factura, servicios) {
  el['texto-emitida'].textContent = textoEmitida(factura);
  el['factura-emitida'].dispatchEvent(new CustomEvent('factura-emitida', { detail: factura }));
  el['formulario-factura'].hidden = true;
  el['factura-emitida'].hidden = false;
  await borrador.terminar();
  estado.inventario = await verInventario(servicios.repositorio);
}

function nuevaFactura() {
  estado.lineas = [];
  estado.clave = crypto.randomUUID();
  borrador.terminar();
  el['formulario-factura'].reset();
  pagos.limpiar();
  avisar([]);
  mostrar(el['aviso-lineas'], '');
  mostrar(el['aviso-borrador'], '');
  el['factura-emitida'].hidden = true;
  el['formulario-factura'].hidden = false;
  pintarLineas();
  el['buscar-producto'].focus();
}

function conectar(obtenerServicios) {
  el['buscar-producto'].addEventListener('input', pintarResultados);
  el['resultados-factura'].addEventListener('click', elegirResultado);
  el['lineas-factura'].addEventListener('input', editarLinea);
  el['lineas-factura'].addEventListener('click', quitarLinea);
  el['agregar-a-mano'].addEventListener('click', agregarEscrito);
  el['pagos-factura'].addEventListener('input', pintarTotales);
  el['pagos-factura'].addEventListener('change', pintarTotales);
  // Lo que se avisa al intentar emitir se va al corregir.
  el['formulario-factura'].addEventListener('input', () => {
    avisar([]);
    borrador.guardar();
  });
  conectarEmision(el, { facturaActual, total: () => totales().total, avisar, alEmitir, obtenerServicios });
  el['nueva-factura'].addEventListener('click', nuevaFactura);
  conectarDescarte(el, { tieneAlgoEscrito: () => borrador.tieneAlgoEscrito(), alDescartar: nuevaFactura });
}

// RN-44: la factura vuelve como quedo, con la misma clave (RN-43).
function restaurar({ borrador: guardado, quitados }) {
  estado.clave = guardado.clave;
  estado.lineas = guardado.lineas;
  el['cliente-nombre'].value = guardado.cliente?.nombre ?? '';
  el['cliente-identificacion'].value = guardado.cliente?.identificacion ?? '';
  pagos.restaurar(guardado.pagos ?? []);
  mostrar(el['aviso-borrador'], textoBorradorRecuperado(quitados));
}

/**
 * RF-24: desde el inventario se puede abrir la factura con un producto ya
 * cargado; facturar.js lee cual de la direccion (?producto=id). Si habia una
 * factura a medio llenar, se recupera y el producto se le agrega (RN-44).
 */
export async function iniciarFactura(obtenerServicios, idProducto, almacen) {
  el = elementosDelPanel();
  pagos = crearPagosFactura(el['pagos-factura'], el['saldo-pago']);
  borrador = crearBorradorFactura({ almacen, leerFactura: borradorActual });
  conectar(obtenerServicios);
  const { repositorio } = await obtenerServicios();
  estado.inventario = await verInventario(repositorio);
  const recuperado = await borrador.recuperar(estado.inventario);
  if (recuperado) {
    restaurar(recuperado);
  }
  pintarLineas();
  const producto = productosFacturables(estado.inventario).find((item) => String(item.id) === idProducto);
  if (producto && !estado.lineas.some((linea) => linea.productoId === producto.id)) {
    agregar(producto);
  }
  await borrador.activar();
}
