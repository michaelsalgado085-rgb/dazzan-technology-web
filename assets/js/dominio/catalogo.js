import { CONFIG } from '../config.js';
import { normalizarTexto } from '../utils.js';
import { porcentajeDescuento } from './producto.js';

/**
 * Filtra productos por categoria. La categoria 'todos' no filtra.
 */
export function filtrarPorCategoria(productos, categoria) {
  if (!categoria || categoria === 'todos') {
    return [...productos];
  }
  return productos.filter((producto) => producto.categoria === categoria);
}

/**
 * Deja solo los productos que se pueden vender ahora.
 * RF-27: lo agotado no se ofrece al publico. El producto no se borra
 * (ADR-002): sigue existiendo para el panel y para las facturas emitidas.
 */
export function soloConExistencias(productos) {
  return productos.filter((producto) => producto.stock > 0);
}

/**
 * Filtra productos dentro de un rango de precio inclusivo.
 */
export function filtrarPorPrecio(productos, minimo, maximo) {
  return productos.filter(
    (producto) => producto.precio >= minimo && producto.precio <= maximo
  );
}

/**
 * RF-09: los limites del filtro de precio a partir de lo escrito. Un campo
 * vacio o que no es numero no limita. Si el minimo quedo mayor que el maximo
 * se intercambian: es lo que la persona quiso decir.
 */
export function limitesDePrecio(minimo, maximo) {
  const desde = Number.isFinite(minimo) && minimo >= 0 ? minimo : 0;
  const hasta = Number.isFinite(maximo) && maximo >= 0 ? maximo : Number.POSITIVE_INFINITY;
  return desde <= hasta ? { minimo: desde, maximo: hasta } : { minimo: hasta, maximo: desde };
}

/**
 * RN-48: el cliente esta filtrando si escribio una busqueda, eligio una
 * categoria o puso un precio. Ordenar no cuenta: no saca productos.
 */
export function hayFiltrosActivos({ termino = '', categoria = 'todos', precio = limitesDePrecio(Number.NaN, Number.NaN) } = {}) {
  return termino.trim() !== '' || categoria !== 'todos' || precio.minimo > 0 || Number.isFinite(precio.maximo);
}

/**
 * RF-17: las ofertas son los productos con precio anterior mayor al actual y
 * con existencias, del mayor descuento al menor.
 */
export function productosEnOferta(productos) {
  return soloConExistencias(productos)
    .filter((producto) => porcentajeDescuento(producto) > 0)
    .sort((a, b) => porcentajeDescuento(b) - porcentajeDescuento(a));
}

const { PALABRAS_IGNORADAS, UNIDADES, SINONIMOS } = CONFIG.BUSQUEDA;
const NUMERO_Y_UNIDAD = new RegExp(`(\\d)[\\s-]+(${UNIDADES.join('|')})\\b`, 'g');

// Minusculas, sin tildes y con el numero pegado a su unidad, para que
// "16 GB", "16-GB" y "16GB" se escriban igual en el producto y en la busqueda.
function textoComparable(texto) {
  return normalizarTexto(texto).replace(NUMERO_Y_UNIDAD, '$1$2');
}

// Se parte por todo lo que no sea letra o numero: "i7-1185G7" son las
// palabras "i7" y "1185g7", en el producto y en la busqueda por igual.
function palabras(texto) {
  return textoComparable(texto).split(/[^a-z0-9]+/).filter((palabra) => palabra !== '');
}

/**
 * RN-36: las palabras que cuentan en una busqueda, sin las de relleno.
 */
export function palabrasDeBusqueda(termino = '') {
  return palabras(termino).filter((palabra) => !PALABRAS_IGNORADAS.includes(palabra));
}

// Solo la palabra completa activa sus sinonimos: "ra" mientras se escribe ya
// encuentra "RAM" por el comienzo, y no debe traer todo lo que dice memoria.
function variantesDe(buscada) {
  return SINONIMOS.find((grupo) => grupo.includes(buscada)) ?? [buscada];
}

function palabrasDelProducto(producto) {
  const especificaciones = Object.entries(producto.especificaciones ?? {}).flat().join(' ');
  const { nombre, marca, categoria, condicion = '' } = producto;
  return palabras(`${nombre} ${marca} ${categoria} ${condicion} ${especificaciones}`);
}

/**
 * RN-36: busca en el nombre, la marca, la categoria, la condicion y todas las
 * especificaciones. Sale solo el producto que tiene TODAS las palabras: con
 * "Intel Core i8" no basta que diga Intel Core, tiene que decir i8, y con
 * "RAM 17 GB" tiene que tener 17gb.
 *
 * Cada palabra se compara con el comienzo de las palabras del producto: "16"
 * encuentra "16gb" y "lati" encuentra "Latitude" mientras se escribe, pero
 * "6gb" no encuentra "16gb".
 *
 * RN-47: "RAM" encuentra tambien lo que dice "Memoria", y al reves.
 *
 * filter conserva el orden, asi que el orden elegido por el cliente se
 * mantiene en los resultados.
 */
export function buscarProductos(productos, termino) {
  const buscadas = palabrasDeBusqueda(termino);
  if (buscadas.length === 0) {
    return [...productos];
  }
  return productos.filter((producto) => {
    const delProducto = palabrasDelProducto(producto);
    return buscadas.every((buscada) => variantesDe(buscada)
      .some((variante) => delProducto.some((palabra) => palabra.startsWith(variante))));
  });
}

// Un producto sin fecha de alta (el catalogo de respaldo en JSON) cuenta
// como el mas antiguo.
function fechaDeAlta(producto) {
  return Date.parse(producto.creadoEn ?? '') || 0;
}

/**
 * RN-37: los ordenes que ofrece la tienda. Por nombre no se ofrece: nadie
 * busca una laptop por la letra con que empieza.
 */
const COMPARADORES = Object.freeze({
  recientes: (a, b) => fechaDeAlta(b) - fechaDeAlta(a),
  'precio-asc': (a, b) => a.precio - b.precio,
  'precio-desc': (a, b) => b.precio - a.precio,
  descuento: (a, b) => porcentajeDescuento(b) - porcentajeDescuento(a)
});

/**
 * Ordena productos segun un criterio conocido. Un criterio desconocido
 * devuelve la lista sin alterar el orden original.
 */
export function ordenarProductos(productos, criterio) {
  const comparador = COMPARADORES[criterio];
  if (!comparador) {
    return [...productos];
  }
  return [...productos].sort(comparador);
}

/**
 * RF-01: cuantos productos se muestran de una vez segun la pantalla.
 */
export function tamanoDePagina(esComputadora, tamanos = CONFIG.CATALOGO_PAGINA) {
  return esComputadora ? tamanos.COMPUTADORA : tamanos.CELULAR;
}

/**
 * RF-01: los primeros productos que caben y cuantos quedan para "Ver más".
 * Recibe la lista ya filtrada y ordenada: cortar es lo ultimo.
 */
export function paginaDeProductos(productos, cantidad) {
  const mostrar = Math.max(0, cantidad);
  return {
    visibles: productos.slice(0, mostrar),
    total: productos.length,
    quedan: Math.max(0, productos.length - mostrar)
  };
}
