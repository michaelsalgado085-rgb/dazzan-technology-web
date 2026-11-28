import { describe, it, expect } from 'vitest';
import { documentoFactura } from '../assets/js/dominio/documento-factura.js';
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
    expect(documento.negocio).toBe(NEGOCIO);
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
  it('pide la factura y el negocio y arma el documento', async () => {
    const pedidas = [];
    const facturas = { obtener: async (id) => (pedidas.push(id), factura()) };
    const configuracion = { leer: async () => NEGOCIO };
    const documento = await prepararImpresion('f1', { facturas, configuracion });
    expect(pedidas).toEqual(['f1']);
    expect(documento.numero).toBe('00769');
  });

  it('si falla una de las dos lecturas, falla la preparacion', async () => {
    const facturas = { obtener: async () => factura() };
    const configuracion = { leer: async () => Promise.reject(new Error('sin red')) };
    await expect(prepararImpresion('f1', { facturas, configuracion })).rejects.toThrow('sin red');
  });
});
