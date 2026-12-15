import { describe, it, expect } from 'vitest';
import { agregarAMano, cambiarLinea, quitarDeLaFactura } from '../assets/js/dominio/armar-factura.js';
import { erroresDeFactura, totalesFactura } from '../assets/js/dominio/factura.js';
import { lineasVigentes } from '../assets/js/dominio/borrador-factura.js';
import { convertirEnFactura } from '../assets/js/dominio/lineas-cotizacion.js';
import { facturaADatos } from '../assets/js/adaptadores/salida/traductor-facturas-supabase.js';
import { lineaFactura } from '../assets/js/adaptadores/entrada/vista-factura.js';

/**
 * RN-56: producto escrito a mano en la factura. Reglas confirmadas por
 * Michael el 15 de diciembre de 2026, a pedido de Julio. Estas pruebas se
 * suben antes de la implementacion.
 */

const MONITOR = {
  // RN-57: las especificaciones se escriben "Nombre: valor", como al agregar un producto.
  productoId: 'a-mano-1', aMano: true, categoria: '', marca: 'Acer', descripcion: 'Monitor 24"', detalle: 'Resolución: Full HD\nEntrada: HDMI',
  precio: 2990, cantidad: 2, descuento: 100, numeroSerie: ''
};
const LATITUDE = { productoId: 'p1', descripcion: 'Latitude 7420', marca: 'Dell', precio: 10500, cantidad: 1, descuento: 0, numeroSerie: '', existencias: 2 };
const factura = (lineas) => ({ cliente: { nombre: 'Ana' }, lineas, descuentoAdicional: 0, pagos: [{ metodo: 'efectivo', monto: totalesFactura({ lineas }).total }] });

describe('agregarAMano (RN-56)', () => {
  it('agrega una linea vacia marcada como escrita a mano', () => {
    const [linea] = agregarAMano([]);
    expect(linea).toEqual({
      productoId: 'a-mano-1', aMano: true, categoria: '', marca: '', descripcion: '', detalle: '',
      precio: Number.NaN, cantidad: 1, descuento: 0, numeroSerie: ''
    });
  });

  it('cada linea a mano tiene su propio id, sin chocar con las del inventario', () => {
    const lineas = agregarAMano(agregarAMano([LATITUDE]));
    expect(lineas.map((linea) => linea.productoId)).toEqual(['p1', 'a-mano-1', 'a-mano-2']);
    const sinLaPrimera = quitarDeLaFactura(lineas, 'a-mano-1');
    expect(agregarAMano(sinLaPrimera).at(-1).productoId).toBe('a-mano-3');
  });

  it('se edita como cualquier otra linea', () => {
    const [linea] = cambiarLinea(agregarAMano([]), 'a-mano-1', { marca: 'Acer', precio: 2990 });
    expect(linea).toMatchObject({ marca: 'Acer', precio: 2990, aMano: true });
  });
});

describe('reglas de la linea escrita a mano (RN-56)', () => {
  it('completa, la factura es valida y suma al total', () => {
    expect(erroresDeFactura(factura([LATITUDE, MONITOR]))).toEqual([]);
    expect(totalesFactura({ lineas: [LATITUDE, MONITOR] }).total).toBe(10500 + 2990 * 2 - 100);
  });

  it('marca, modelo y especificaciones son obligatorios', () => {
    expect(erroresDeFactura(factura([{ ...MONITOR, marca: ' ' }]))).toContain('Escribe la marca del producto escrito a mano.');
    expect(erroresDeFactura(factura([{ ...MONITOR, descripcion: '' }]))).toContain('Escribe el modelo del producto escrito a mano.');
    expect(erroresDeFactura(factura([{ ...MONITOR, detalle: '' }]))).toContain('Escribe las especificaciones de Monitor 24".');
  });

  it('el precio tiene que ser mayor que cero', () => {
    expect(erroresDeFactura(factura([{ ...MONITOR, precio: 0 }]))).toContain('Escribe el precio de Monitor 24".');
    expect(erroresDeFactura(factura([{ ...MONITOR, precio: Number.NaN }]))).toContain('Escribe el precio de Monitor 24".');
  });

  it('no depende de existencias: no es del inventario', () => {
    expect(erroresDeFactura(factura([{ ...MONITOR, cantidad: 50 }]))).toEqual([]);
  });
});

describe('borrador con lineas a mano (RN-44 y RN-56)', () => {
  it('al recuperar el borrador la linea a mano se conserva tal cual', () => {
    const { lineas, quitados } = lineasVigentes([MONITOR], []);
    expect(lineas).toEqual([MONITOR]);
    expect(quitados).toEqual([]);
  });
});

describe('facturaADatos con lineas a mano (RN-56)', () => {
  it('la linea a mano viaja con sus datos y sin producto', () => {
    expect(facturaADatos(factura([MONITOR])).lineas).toEqual([{
      producto_id: null, cantidad: 2, descuento: 100, numero_serie: '',
      marca: 'Acer', descripcion: 'Monitor 24"', detalle: 'Full HD · HDMI', precio_unitario: 2990
    }]);
  });

  it('la del inventario sigue sin mandar precio: lo pone la base', () => {
    expect(facturaADatos(factura([LATITUDE])).lineas[0]).not.toHaveProperty('precio_unitario');
  });
});

describe('convertir una cotizacion con lineas a mano (RN-53 y RN-56)', () => {
  it('lo escrito a mano pasa a la factura con su nombre, cantidad, descuento y precio', () => {
    const cotizacion = { lineas: [{ id: 'mano-1', productoId: null, nombre: 'Monitor ACER', cantidad: 3, precio: 2990, descuento: 50 }] };
    const { borrador, fuera } = convertirEnFactura(cotizacion, 'c');
    expect(borrador.lineas).toEqual([{
      productoId: 'a-mano-1', aMano: true, categoria: '', marca: '', descripcion: 'Monitor ACER', detalle: '',
      precio: 2990, cantidad: 3, descuento: 50, numeroSerie: ''
    }]);
    expect(fuera).toEqual([]);
  });
});

describe('lineaFactura escrita a mano (RN-56)', () => {
  it('pide marca, modelo, especificaciones y precio, y escapa lo escrito', () => {
    const html = lineaFactura({ ...MONITOR, marca: '<b>Acer</b>' });
    for (const campo of ['marca', 'descripcion', 'detalle', 'precio', 'cantidad', 'descuento', 'numeroSerie']) {
      expect(html).toContain(`data-campo="${campo}"`);
    }
    expect(html).toContain('&lt;b&gt;Acer&lt;/b&gt;');
    expect(html).not.toContain('<b>Acer</b>');
    expect(html).not.toContain('en existencia');
  });
});
