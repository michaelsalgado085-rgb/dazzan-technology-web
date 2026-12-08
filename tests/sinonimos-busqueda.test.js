import { describe, it, expect } from 'vitest';
import { buscarProductos } from '../assets/js/dominio/catalogo.js';

// Una laptop nueva con la plantilla y una vieja escrita antes de ella.
const NUEVA = {
  id: 'nueva',
  nombre: 'Latitude 7420',
  marca: 'Dell',
  categoria: 'laptops',
  especificaciones: { CPU: 'Intel Core i7', SO: 'Windows 11', RAM: '16 GB', Almacenamiento: '512 GB SSD', Pantalla: '14"' }
};
const VIEJA = {
  id: 'vieja',
  nombre: 'OptiPlex 7050',
  marca: 'Dell',
  categoria: 'escritorio',
  especificaciones: { Procesador: 'Intel Core i5', Memoria: '8 GB DDR4', Sistema: 'Windows 10', Disco: '256 GB' }
};
const TECLADO = { id: 'teclado', nombre: 'Kumara K552', marca: 'Redragon', categoria: 'teclados', especificaciones: { Switches: 'Outemu Blue' } };
const PRODUCTOS = [NUEVA, VIEJA, TECLADO];
const ids = (lista) => lista.map((producto) => producto.id);

describe('buscarProductos: el nombre de cada dato (RN-47)', () => {
  it('RAM encuentra todas las computadoras, digan RAM o Memoria', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'RAM'))).toEqual(['nueva', 'vieja']);
    expect(ids(buscarProductos(PRODUCTOS, 'memoria'))).toEqual(['nueva', 'vieja']);
  });

  it('CPU y procesador son lo mismo', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'cpu'))).toEqual(['nueva', 'vieja']);
    expect(ids(buscarProductos(PRODUCTOS, 'procesador'))).toEqual(['nueva', 'vieja']);
  });

  it('SO, sistema operativo, almacenamiento y disco', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'SO'))).toEqual(['nueva', 'vieja']);
    expect(ids(buscarProductos(PRODUCTOS, 'sistema operativo'))).toEqual(['nueva', 'vieja']);
    expect(ids(buscarProductos(PRODUCTOS, 'almacenamiento'))).toEqual(['nueva', 'vieja']);
    expect(ids(buscarProductos(PRODUCTOS, 'disco'))).toEqual(['nueva', 'vieja']);
  });
});

describe('buscarProductos: sinonimos junto a otras palabras (RN-47)', () => {
  it('RAM con un valor sigue exigiendo el valor', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'RAM 16 GB'))).toEqual(['nueva']);
    expect(ids(buscarProductos(PRODUCTOS, 'memoria 8gb'))).toEqual(['vieja']);
    expect(buscarProductos(PRODUCTOS, 'RAM 17 GB')).toEqual([]);
  });

  it('un teclado no sale al buscar RAM', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'ram'))).not.toContain('teclado');
  });

  it('a medio escribir solo vale el comienzo: "ra" no trae lo que dice Memoria', () => {
    expect(ids(buscarProductos(PRODUCTOS, 'ra'))).toEqual(['nueva']);
  });
});
