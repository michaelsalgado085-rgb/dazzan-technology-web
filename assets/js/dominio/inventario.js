import { CONDICION, CONFIG } from '../config.js';
import { normalizarTexto } from '../utils.js';
import { erroresDeFotos } from './fotos.js';

/**
 * Reglas del inventario que carga el cliente desde el panel (RF-23).
 * Confirmadas por Michael el 22 de noviembre de 2026.
 */

const SEPARADOR_ESPECIFICACION = ':';

/**
 * Regla 2: la condicion que se sugiere segun la categoria (RN-01).
 */
export function condicionSugerida(categoria) {
  return CONFIG.CATEGORIAS_USADAS.includes(categoria) ? CONDICION.USADO : CONDICION.NUEVO;
}

/**
 * RN-38: la descripcion que corresponde al elegir una condicion. Solo
 * reemplaza una descripcion vacia o una de las automaticas; lo que Julio
 * escribio a mano nunca se pisa.
 */
export function descripcionSugerida(descripcionActual, condicion, textos = CONFIG.DESCRIPCION_POR_CONDICION) {
  const actual = String(descripcionActual ?? '').trim();
  const esAutomatica = actual === '' || Object.values(textos).includes(actual);
  if (!esAutomatica || !textos[condicion]) {
    return descripcionActual ?? '';
  }
  return textos[condicion];
}

/**
 * RN-46: primero los datos de orden fijo que tenga (CPU, SO, RAM,
 * Almacenamiento, Pantalla); despues lo demas, en el orden en que se escribio.
 */
export function ordenarEspecificaciones(especificaciones = {}, orden = CONFIG.ESPECIFICACIONES.ORDEN) {
  const fijas = orden.filter((nombre) => nombre in especificaciones);
  const demas = Object.keys(especificaciones).filter((nombre) => !orden.includes(nombre));
  return Object.fromEntries([...fijas, ...demas].map((nombre) => [nombre, especificaciones[nombre]]));
}

/**
 * Regla 7: una especificacion por linea, "Nombre: valor". Las lineas vacias
 * y las de la plantilla que quedaron sin valor ("SO: ") se ignoran; el valor
 * puede llevar dos puntos ("Pantalla: 16:9").
 */
export function leerEspecificaciones(texto = '') {
  const especificaciones = {};
  for (const linea of texto.split('\n')) {
    const posicion = linea.indexOf(SEPARADOR_ESPECIFICACION);
    if (posicion > 0) {
      const nombre = linea.slice(0, posicion).trim();
      const valor = linea.slice(posicion + 1).trim();
      if (nombre && valor) {
        especificaciones[nombre] = valor;
      }
    }
  }
  return ordenarEspecificaciones(especificaciones);
}

/**
 * Lo inverso, para mostrar las especificaciones al editar un producto. Una
 * laptop muestra siempre las cinco lineas de RN-46, llenas o por llenar, y
 * debajo lo que traiga de mas.
 */
export function especificacionesComoTexto(especificaciones = {}, categoria = '', reglas = CONFIG.ESPECIFICACIONES) {
  const conPlantilla = categoria === reglas.CATEGORIA_CON_PLANTILLA;
  const base = conPlantilla ? Object.fromEntries(reglas.ORDEN.map((nombre) => [nombre, ''])) : {};
  return Object.entries(ordenarEspecificaciones({ ...base, ...especificaciones }, reglas.ORDEN))
    .map(([nombre, valor]) => `${nombre}${SEPARADOR_ESPECIFICACION} ${valor}`)
    .join('\n');
}

/**
 * RN-46: al cambiar de categoria, una laptop recibe la plantilla y otra
 * categoria la pierde; lo que ya estaba escrito se conserva.
 */
export function especificacionesAlElegirCategoria(texto, categoria) {
  return especificacionesComoTexto(leerEspecificaciones(texto), categoria);
}

/**
 * RN-57: el texto que imprime la factura, igual que detalle_de_especificaciones()
 * de la base: los valores en el orden de RN-46, separados por " · ".
 */
export function detalleDeEspecificaciones(texto = '') {
  return Object.values(leerEspecificaciones(texto)).join(' · ');
}

export function lineasSinFormato(texto = '') {
  return texto
    .split('\n')
    .map((linea) => linea.trim())
    .filter((linea) => linea !== '' && !(linea.indexOf(SEPARADOR_ESPECIFICACION) > 0));
}

function erroresDeTexto(producto) {
  const errores = [];
  if (!producto.nombre?.trim()) {
    errores.push('Escribe el nombre del producto.');
  }
  if (!producto.marca?.trim()) {
    errores.push('Escribe la marca.');
  }
  if (!CONFIG.CATEGORIAS.includes(producto.categoria)) {
    errores.push('Elige una categoría.');
  }
  if (!Object.values(CONDICION).includes(producto.condicion)) {
    errores.push('Elige si es nuevo o usado.');
  }
  return errores;
}

function erroresDeNumeros(producto) {
  const errores = [];
  if (!Number.isFinite(producto.precio) || producto.precio < 0) {
    errores.push('El precio debe ser un número, cero o más.');
  }
  const anterior = producto.precioAnterior;
  if (anterior !== null && anterior !== undefined && !(anterior > producto.precio)) {
    errores.push('El precio anterior debe ser mayor que el precio.');
  }
  if (!Number.isInteger(producto.stock) || producto.stock < 0) {
    errores.push('Las existencias deben ser un número entero, cero o más.');
  }
  return errores;
}

/**
 * Todo lo que impide guardar el producto. Lista vacia: se puede guardar.
 * `textoEspecificaciones` es lo que escribio el cliente, para avisarle de
 * una linea que no se entendio en vez de perderla en silencio.
 */
export function erroresDeProducto(producto, textoEspecificaciones = '') {
  const errores = [
    ...erroresDeTexto(producto),
    ...erroresDeNumeros(producto),
    ...erroresDeFotos(producto.fotos)
  ];
  for (const linea of lineasSinFormato(textoEspecificaciones)) {
    errores.push(`La especificación "${linea}" necesita dos puntos, por ejemplo "Memoria: 8 GB".`);
  }
  return errores;
}

/**
 * Regla 8: otro producto con el mismo nombre y marca, sin importar
 * mayusculas ni tildes. Al editar, el propio producto no cuenta.
 */
export function buscarDuplicado(producto, inventario) {
  const clave = (item) => `${normalizarTexto(item.nombre).trim()}|${normalizarTexto(item.marca).trim()}`;
  return inventario.find((item) => item.id !== producto.id && clave(item) === clave(producto)) ?? null;
}

/**
 * Regla 6: lo agotado sigue en el panel, al final de la lista.
 */
export function ordenarInventario(inventario) {
  return [...inventario].sort(
    (a, b) => Number(a.stock === 0) - Number(b.stock === 0) || a.nombre.localeCompare(b.nombre, 'es')
  );
}

/**
 * Cuantos modelos hay, cuantas unidades suman y cuantos estan agotados.
 * Se calcula sobre todo el inventario, no sobre lo que filtra el buscador.
 */
export function resumenInventario(inventario) {
  return {
    productos: inventario.length,
    unidades: inventario.reduce((suma, producto) => suma + producto.stock, 0),
    agotados: inventario.filter((producto) => producto.stock === 0).length
  };
}
