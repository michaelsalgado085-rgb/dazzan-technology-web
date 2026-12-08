import { describe, it, expect } from 'vitest';
import {
  erroresDeProducto,
  especificacionesAlElegirCategoria,
  especificacionesComoTexto,
  leerEspecificaciones,
  ordenarEspecificaciones
} from '../assets/js/dominio/inventario.js';

const PLANTILLA = 'CPU: \nSO: \nRAM: \nAlmacenamiento: \nPantalla: ';
const claves = (objeto) => Object.keys(objeto);

describe('ordenarEspecificaciones (RN-46)', () => {
  it('primero CPU, SO, RAM, Almacenamiento y Pantalla, sin importar como lleguen', () => {
    const desordenadas = { Pantalla: '14"', RAM: '16 GB', CPU: 'i7', Almacenamiento: '512 GB', SO: 'Windows 11' };
    expect(claves(ordenarEspecificaciones(desordenadas))).toEqual(['CPU', 'SO', 'RAM', 'Almacenamiento', 'Pantalla']);
  });

  it('lo demas va debajo, en el orden en que se escribio', () => {
    const conExtras = { Teclado: 'retroiluminado', RAM: '8 GB', 'Tarjeta gráfica': 'RTX 3050', CPU: 'i5' };
    expect(claves(ordenarEspecificaciones(conExtras))).toEqual(['CPU', 'RAM', 'Teclado', 'Tarjeta gráfica']);
  });

  it('sin especificaciones devuelve un objeto vacio', () => {
    expect(ordenarEspecificaciones()).toEqual({});
    expect(ordenarEspecificaciones({})).toEqual({});
  });
});

describe('leerEspecificaciones con la plantilla (RN-46)', () => {
  it('las lineas de la plantilla sin valor no se guardan', () => {
    expect(leerEspecificaciones('CPU: i7\nSO: \nRAM: 16 GB\nAlmacenamiento:\nPantalla: ')).toEqual({ CPU: 'i7', RAM: '16 GB' });
  });

  it('devuelve el orden fijo aunque se escriba en otro', () => {
    expect(claves(leerEspecificaciones('Color: gris\nRAM: 8 GB\nCPU: i5'))).toEqual(['CPU', 'RAM', 'Color']);
  });

  it('una linea de la plantilla vacia no es un error, una sin dos puntos si', () => {
    const producto = { nombre: 'X', marca: 'Dell', categoria: 'laptops', condicion: 'usado', precio: 1, stock: 1, fotos: [] };
    expect(erroresDeProducto(producto, PLANTILLA)).toEqual([]);
    expect(erroresDeProducto(producto, 'CPU: i7\nWindows 11')).toHaveLength(1);
  });
});

describe('especificacionesComoTexto (RN-46)', () => {
  it('una laptop nueva trae las cinco lineas por llenar', () => {
    expect(especificacionesComoTexto({}, 'laptops')).toBe(PLANTILLA);
  });

  it('una laptop guardada muestra lo suyo en las cinco lineas y los extras debajo', () => {
    const texto = especificacionesComoTexto({ 'Tarjeta gráfica': 'RTX 3050', RAM: '16 GB', CPU: 'i7' }, 'laptops');
    expect(texto).toBe('CPU: i7\nSO: \nRAM: 16 GB\nAlmacenamiento: \nPantalla: \nTarjeta gráfica: RTX 3050');
  });

  it('otra categoria no lleva plantilla', () => {
    expect(especificacionesComoTexto({ Switches: 'Blue' }, 'teclados')).toBe('Switches: Blue');
    expect(especificacionesComoTexto({}, 'mouse')).toBe('');
  });
});

describe('especificacionesAlElegirCategoria (RN-46)', () => {
  it('al elegir laptops aparece la plantilla y se conserva lo escrito', () => {
    expect(especificacionesAlElegirCategoria('RAM: 8 GB', 'laptops')).toBe('CPU: \nSO: \nRAM: 8 GB\nAlmacenamiento: \nPantalla: ');
  });

  it('al pasar a otra categoria se va la plantilla vacia, no lo escrito', () => {
    expect(especificacionesAlElegirCategoria(PLANTILLA, 'teclados')).toBe('');
    expect(especificacionesAlElegirCategoria(`${PLANTILLA}\nColor: negro`, 'teclados')).toBe('Color: negro');
  });
});
