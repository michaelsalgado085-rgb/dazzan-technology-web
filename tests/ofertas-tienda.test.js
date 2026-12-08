import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { limitesDePrecio } from '../assets/js/dominio/catalogo.js';
import { crearOfertas } from '../assets/js/adaptadores/entrada/ofertas-tienda.js';

const SIN_PRECIO = limitesDePrecio(Number.NaN, Number.NaN);
const SIN_FILTROS = { termino: '', categoria: 'todos', precio: SIN_PRECIO, orden: 'recientes' };

const EN_OFERTA = { id: 'a', nombre: 'EliteBook', marca: 'HP', categoria: 'laptops', condicion: 'usado', precio: 100, precioAnterior: 150, stock: 2, especificaciones: {}, fotos: [] };
const SIN_OFERTA = { ...EN_OFERTA, id: 'b', precioAnterior: null };

function armar(productos) {
  const seccion = { hidden: true };
  const lista = { innerHTML: '' };
  const ofertas = crearOfertas(seccion, lista);
  ofertas.pintar(productos, () => '#');
  return { seccion, lista, ofertas };
}

describe('crearOfertas (RF-17, RN-48)', () => {
  it('se ve sin filtros y se esconde mientras el cliente busca', () => {
    const { seccion, lista, ofertas } = armar([EN_OFERTA, SIN_OFERTA]);
    expect(lista.innerHTML).toContain('EliteBook');
    ofertas.mostrarSegun(SIN_FILTROS);
    expect(seccion.hidden).toBe(false);
    ofertas.mostrarSegun({ ...SIN_FILTROS, termino: 'thinkpad' });
    expect(seccion.hidden).toBe(true);
    ofertas.mostrarSegun(SIN_FILTROS);
    expect(seccion.hidden).toBe(false);
  });

  it('sin productos en oferta la franja no aparece', () => {
    const { seccion, ofertas } = armar([SIN_OFERTA]);
    ofertas.mostrarSegun(SIN_FILTROS);
    expect(seccion.hidden).toBe(true);
  });
});

describe('orden de la tienda (RN-48)', () => {
  it('primero el buscador, despues las ofertas y al final el catalogo', () => {
    const html = readFileSync('index.html', 'utf8');
    const posicion = (id) => html.indexOf(id);
    expect(posicion('id="buscador"')).toBeLessThan(posicion('id="ofertas"'));
    expect(posicion('id="ofertas"')).toBeLessThan(posicion('id="rejilla"'));
  });
});
