import { describe, it, expect } from 'vitest';
import { hayFiltrosActivos, limitesDePrecio } from '../assets/js/dominio/catalogo.js';

const SIN_PRECIO = limitesDePrecio(Number.NaN, Number.NaN);
const SIN_FILTROS = { termino: '', categoria: 'todos', precio: SIN_PRECIO, orden: 'recientes' };

describe('hayFiltrosActivos (RN-48)', () => {
  it('sin busqueda, categoria ni precio no hay filtros', () => {
    expect(hayFiltrosActivos(SIN_FILTROS)).toBe(false);
    expect(hayFiltrosActivos()).toBe(false);
  });

  it('una busqueda, una categoria o un precio cuentan como filtro', () => {
    expect(hayFiltrosActivos({ ...SIN_FILTROS, termino: 'ram' })).toBe(true);
    expect(hayFiltrosActivos({ ...SIN_FILTROS, categoria: 'laptops' })).toBe(true);
    expect(hayFiltrosActivos({ ...SIN_FILTROS, precio: limitesDePrecio(5000, Number.NaN) })).toBe(true);
    expect(hayFiltrosActivos({ ...SIN_FILTROS, precio: limitesDePrecio(Number.NaN, 20000) })).toBe(true);
  });

  it('solo espacios en el buscador no es una busqueda', () => {
    expect(hayFiltrosActivos({ ...SIN_FILTROS, termino: '   ' })).toBe(false);
  });

  it('cambiar el orden no cuenta: no saca productos', () => {
    expect(hayFiltrosActivos({ ...SIN_FILTROS, orden: 'precio-asc' })).toBe(false);
  });
});
