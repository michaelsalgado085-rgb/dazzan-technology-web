import { describe, it, expect } from 'vitest';
import { documentoFactura, formatearIdentificacion } from '../assets/js/dominio/documento-factura.js';
import { prepararImpresion } from '../assets/js/casos-de-uso/imprimir-factura.js';

const NEGOCIO = { razonSocial: 'DAZZAN S. de R.L.', rtn: '05019024076200', cai: '' };

function factura(cambios = {}) {
  return {
    id: 'f1',
    numero: 769,
    emitidaEn: '2026-11-25T15:00:00Z',
    cliente: { nombre: 'Ana Pérez', identificacion: '' },
    lineas: [{ cantidad: 1, descripcion: 'Latitude 7420', marca: 'Dell', precio: 10500, descuento: 0, numeroSerie: '', importe: 10500 }],
    pagos: [{ metodo: 'efectivo', monto: 10500 }],
    subtotal: 10500,
    descuentoAdicional: 0,
    total: 10500,
    anulada: false,
    ...cambios
  };
}

describe('documentoFactura (RF-26)', () => {
  it('lleva el numero con cinco digitos (RN-24)', () => {
    expect(documentoFactura(factura(), NEGOCIO).numero).toBe('00769');
  });

  it('copia negocio, cliente, lineas, pagos y totales', () => {
    const documento = documentoFactura(factura(), NEGOCIO);
    expect(documento.negocio.razonSocial).toBe(NEGOCIO.razonSocial);
    expect(documento.cliente.nombre).toBe('Ana Pérez');
    expect(documento.lineas).toHaveLength(1);
    expect(documento.total).toBe(10500);
  });

  it('la fecha es el dia de la venta, sin hora', () => {
    const { fecha } = documentoFactura(factura(), NEGOCIO);
    expect([fecha.getHours(), fecha.getMinutes()]).toEqual([0, 0]);
  });
});

describe('documentoFactura: garantia (RN-25)', () => {
  it('vence el mismo dia, tres meses despues', () => {
    const { fecha, garantia } = documentoFactura(factura({ emitidaEn: '2026-11-25T15:00:00Z' }), NEGOCIO);
    expect(garantia.meses).toBe(3);
    expect(garantia.vence.getMonth()).toBe((fecha.getMonth() + 3) % 12);
    expect(garantia.vence.getDate()).toBe(fecha.getDate());
  });

  it('el ejemplo del cliente: del 30 de noviembre al 2 de marzo', () => {
    const local = new Date(2026, 10, 30, 12).toISOString();
    const { garantia } = documentoFactura(factura({ emitidaEn: local }), NEGOCIO);
    expect([garantia.vence.getFullYear(), garantia.vence.getMonth(), garantia.vence.getDate()]).toEqual([2027, 2, 2]);
  });

  it('una factura anulada se marca como anulada', () => {
    expect(documentoFactura(factura({ anulada: true }), NEGOCIO).anulada).toBe(true);
    expect(documentoFactura(factura({ anulada: undefined }), NEGOCIO).anulada).toBe(false);
  });

  it('un numero invalido no se imprime', () => {
    expect(() => documentoFactura(factura({ numero: 0 }), NEGOCIO)).toThrow(RangeError);
  });
});

describe('prepararImpresion', () => {
  it('usa los datos del emisor guardados en la factura, no los de hoy (RN-42)', async () => {
    const leidas = [];
    const emisor = { ...NEGOCIO, direccion: 'Local de cuando se emitio' };
    const facturas = { obtener: async () => ({ ...factura(), emisor }) };
    const configuracion = { leer: async () => (leidas.push('hoy'), { ...NEGOCIO, direccion: 'Local nuevo' }) };
    const documento = await prepararImpresion('f1', { facturas, configuracion });
    expect(documento.negocio.direccion).toBe('Local de cuando se emitio');
    expect(leidas).toEqual([]);
  });

  it('una factura sin copia del emisor usa los datos del negocio de hoy', async () => {
    const pedidas = [];
    const facturas = { obtener: async (id) => (pedidas.push(id), { ...factura(), emisor: null }) };
    const configuracion = { leer: async () => NEGOCIO };
    const documento = await prepararImpresion('f1', { facturas, configuracion });
    expect(pedidas).toEqual(['f1']);
    expect(documento.numero).toBe('00769');
  });

  it('si falla la lectura que hace falta, falla la preparacion', async () => {
    const facturas = { obtener: async () => factura() };
    const configuracion = { leer: async () => Promise.reject(new Error('sin red')) };
    await expect(prepararImpresion('f1', { facturas, configuracion })).rejects.toThrow('sin red');
  });
});

describe('formatearIdentificacion', () => {
  it('un RTN de 14 digitos va en grupos 4-4-6', () => {
    expect(formatearIdentificacion('05019024076200')).toBe('0501-9024-076200');
  });

  it('una identidad de 13 digitos va en grupos 4-4-5', () => {
    expect(formatearIdentificacion('0501199001234')).toBe('0501-1990-01234');
  });

  it('acepta lo escrito con guiones o espacios', () => {
    expect(formatearIdentificacion(' 0501 9024-0762 00 ')).toBe('0501-9024-076200');
  });

  it('otro largo se deja como se escribio', () => {
    expect(formatearIdentificacion(' 08797 ')).toBe('08797');
    expect(formatearIdentificacion('')).toBe('');
    expect(formatearIdentificacion()).toBe('');
  });
});

describe('documentoFactura: RTN/ID con guiones', () => {
  it('formatea el RTN del negocio y la identificacion del cliente', () => {
    const documento = documentoFactura(
      factura({ cliente: { nombre: 'Ana', identificacion: '0501199001234' } }),
      NEGOCIO
    );
    expect(documento.negocio.rtn).toBe('0501-9024-076200');
    expect(documento.cliente.identificacion).toBe('0501-1990-01234');
  });

  it('no cambia los datos que recibe', () => {
    documentoFactura(factura(), NEGOCIO);
    expect(NEGOCIO.rtn).toBe('05019024076200');
  });
});
