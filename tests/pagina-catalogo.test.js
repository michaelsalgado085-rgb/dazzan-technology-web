import { describe, it, expect } from 'vitest';
import { paginaDeProductos, tamanoDePagina } from '../assets/js/dominio/catalogo.js';

const PRODUCTOS = Array.from({ length: 30 }, (_, indice) => ({ id: `p${indice + 1}` }));

describe('tamanoDePagina (RF-01)', () => {
  it('12 en el celular y 24 en la computadora', () => {
    expect(tamanoDePagina(false)).toBe(12);
    expect(tamanoDePagina(true)).toBe(24);
  });

  it('usa los tamanos que reciba', () => {
    expect(tamanoDePagina(true, { CELULAR: 6, COMPUTADORA: 9 })).toBe(9);
  });
});

describe('paginaDeProductos (RF-01)', () => {
  it('los primeros que caben y cuantos quedan', () => {
    const pagina = paginaDeProductos(PRODUCTOS, 12);
    expect(pagina.visibles.map((producto) => producto.id)).toEqual(PRODUCTOS.slice(0, 12).map((producto) => producto.id));
    expect([pagina.total, pagina.quedan]).toEqual([30, 18]);
  });

  it('pedir mas de los que hay los muestra todos y no quedan', () => {
    const pagina = paginaDeProductos(PRODUCTOS, 36);
    expect([pagina.visibles.length, pagina.quedan]).toEqual([30, 0]);
  });

  it('justo en el limite no quedan', () => {
    expect(paginaDeProductos(PRODUCTOS.slice(0, 12), 12).quedan).toBe(0);
  });

  it('sin productos no hay nada que mostrar', () => {
    expect(paginaDeProductos([], 12)).toEqual({ visibles: [], total: 0, quedan: 0 });
  });

  it('una cantidad negativa se toma como cero', () => {
    expect(paginaDeProductos(PRODUCTOS, -3)).toMatchObject({ visibles: [], quedan: 30 });
  });

  it('no modifica la lista original', () => {
    paginaDeProductos(PRODUCTOS, 5);
    expect(PRODUCTOS).toHaveLength(30);
  });
});
