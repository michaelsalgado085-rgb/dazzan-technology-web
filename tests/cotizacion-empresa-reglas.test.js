import { describe, it, expect } from 'vitest';
import { erroresCotizacion, fechaDeValidez, lineasParaFactura, numeroCotizacion } from '../assets/js/dominio/cotizacion-empresa.js';

const LINEA = { nombre: 'Monitor', cantidad: 1, precio: 2990, llevaIsv: true };
const VALIDA = { cliente: { empresa: 'INDISA', rtn: '05019025261504' }, lineas: [LINEA], descuentoGeneral: 0 };

describe('numeroCotizacion y fechaDeValidez (RN-51, RN-52)', () => {
  it('COT con cuatro digitos, y sigue creciendo despues de 9999', () => {
    expect(numeroCotizacion(1)).toBe('COT-0001');
    expect(numeroCotizacion(10000)).toBe('COT-10000');
  });

  it('valida 15 dias, cruzando de mes y de anio', () => {
    expect(fechaDeValidez(new Date(2026, 11, 20)).toDateString()).toBe(new Date(2027, 0, 4).toDateString());
  });
});

describe('erroresCotizacion: cliente y cantidad de lineas (RF-39)', () => {
  it('una cotizacion completa no tiene errores; el RTN es opcional', () => {
    expect(erroresCotizacion(VALIDA)).toEqual([]);
    expect(erroresCotizacion({ ...VALIDA, cliente: { empresa: 'INDISA' } })).toEqual([]);
  });

  it('pide la empresa y un RTN de 14 digitos si se escribe', () => {
    expect(erroresCotizacion({ ...VALIDA, cliente: { empresa: ' ', rtn: '123' } })).toEqual([
      'Escribe el nombre de la empresa.', 'El RTN debe tener 14 dígitos.'
    ]);
  });

  it('entre 1 y 20 productos', () => {
    expect(erroresCotizacion({ ...VALIDA, lineas: [] })).toContain('Agrega al menos un producto.');
    expect(erroresCotizacion({ ...VALIDA, lineas: Array(20).fill(LINEA) })).toEqual([]);
    expect(erroresCotizacion({ ...VALIDA, lineas: Array(21).fill(LINEA) })).toContain('Máximo 20 productos por cotización.');
  });
});

describe('erroresCotizacion: cada linea y el descuento general (RF-39)', () => {
  it('nombre, cantidad entera, precio y descuento dentro del importe', () => {
    const mala = { nombre: '', cantidad: 1.5, precio: 0, descuento: 10, llevaIsv: false };
    expect(erroresCotizacion({ ...VALIDA, lineas: [mala] })).toEqual([
      'Producto 1: escribe el nombre.',
      'Producto 1: la cantidad debe ser un número entero de 1 o más.',
      'Producto 1: el precio debe ser mayor que cero.',
      'Producto 1: el descuento debe estar entre cero y el importe del producto.'
    ]);
  });

  it('el descuento general no puede ser negativo ni pasar el total', () => {
    expect(erroresCotizacion({ ...VALIDA, descuentoGeneral: -1 })).toContain('El descuento general debe estar entre cero y el total.');
    expect(erroresCotizacion({ ...VALIDA, descuentoGeneral: 2991 })).toContain('El descuento general debe estar entre cero y el total.');
    expect(erroresCotizacion({ ...VALIDA, descuentoGeneral: 2990 })).toEqual([]);
  });
});

describe('lineasParaFactura (RN-53)', () => {
  it('pasan las del inventario; las escritas a mano se avisan por nombre', () => {
    const lineas = [{ ...LINEA, productoId: 'p1', cantidad: 2, descuento: 50 }, { ...LINEA, nombre: 'Monitor ACER' }];
    expect(lineasParaFactura(lineas)).toEqual({ aFactura: [{ productoId: 'p1', cantidad: 2, descuento: 50 }], fuera: ['Monitor ACER'] });
  });
});
