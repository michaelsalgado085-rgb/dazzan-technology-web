import { describe, it, expect } from 'vitest';
import { filtrarPorPrecio, limitesDePrecio, productosEnOferta } from '../assets/js/dominio/catalogo.js';

const PRODUCTOS = [
  { id: 'a', precio: 9900, precioAnterior: 11000, stock: 2 },
  { id: 'b', precio: 13900, precioAnterior: null, stock: 3 },
  { id: 'c', precio: 1150, precioAnterior: 1500, stock: 5 },
  { id: 'd', precio: 8000, precioAnterior: 10000, stock: 0 }
];
const ids = (lista) => lista.map((producto) => producto.id);

describe('limitesDePrecio (RF-09)', () => {
  it('con los dos campos usa esos limites', () => {
    expect(limitesDePrecio(1000, 10000)).toEqual({ minimo: 1000, maximo: 10000 });
  });

  it('un campo vacio no limita', () => {
    expect(limitesDePrecio(Number.NaN, 5000)).toEqual({ minimo: 0, maximo: 5000 });
    expect(limitesDePrecio(2000, Number.NaN)).toEqual({ minimo: 2000, maximo: Number.POSITIVE_INFINITY });
  });

  it('si el minimo es mayor que el maximo se intercambian', () => {
    expect(limitesDePrecio(10000, 1000)).toEqual({ minimo: 1000, maximo: 10000 });
  });

  it('un numero negativo no limita', () => {
    expect(limitesDePrecio(-5, -1)).toEqual({ minimo: 0, maximo: Number.POSITIVE_INFINITY });
  });

  it('con los limites calculados filtra la lista', () => {
    const { minimo, maximo } = limitesDePrecio(Number.NaN, 10000);
    expect(ids(filtrarPorPrecio(PRODUCTOS, minimo, maximo))).toEqual(['a', 'c', 'd']);
  });
});

describe('productosEnOferta (RF-17)', () => {
  it('solo los que tienen precio anterior mayor y existencias, del mayor descuento al menor', () => {
    // c baja 23% y a 10%; d esta agotado y b no tiene precio anterior.
    expect(ids(productosEnOferta(PRODUCTOS))).toEqual(['c', 'a']);
  });

  it('sin ofertas devuelve una lista vacia', () => {
    expect(productosEnOferta([PRODUCTOS[1]])).toEqual([]);
  });

  it('no modifica la lista original', () => {
    const lista = [...PRODUCTOS];
    productosEnOferta(lista);
    expect(ids(lista)).toEqual(['a', 'b', 'c', 'd']);
  });
});
