import { describe, it, expect } from 'vitest';
import {
  detalleHistorial,
  filaHistorial,
  listaHistorial,
  textoConfirmarAnular
} from '../assets/js/adaptadores/entrada/vista-historial.js';

const FACTURA = {
  id: 'f1',
  numero: 769,
  emitidaEn: '2026-11-25T15:00:00Z',
  cliente: { nombre: 'Ana Pérez', identificacion: '' },
  total: 10000,
  anulada: false
};
const sinEspacios = (texto) => texto.replace(/\s/g, '');

describe('filaHistorial (RF-28)', () => {
  it('numero con cinco digitos, cliente, fecha y total', () => {
    const html = filaHistorial(FACTURA);
    expect(html).toContain('00769');
    expect(html).toContain('Ana Pérez');
    expect(html).toContain('25/11/2026');
    expect(sinEspacios(html)).toContain('L10,000.00');
  });

  it('una anulada se marca', () => {
    const html = filaHistorial({ ...FACTURA, anulada: true });
    expect(html).toContain('historial__fila--anulada');
    expect(html).toContain('Anulada');
  });

  it('escapa el nombre del cliente', () => {
    const html = filaHistorial({ ...FACTURA, cliente: { nombre: '<img src=x>' } });
    expect(html).not.toContain('<img src=x>');
  });
});

describe('listaHistorial', () => {
  it('una fila por factura', () => {
    expect(listaHistorial([FACTURA, { ...FACTURA, id: 'f2' }]).match(/data-id=/g)).toHaveLength(2);
  });

  it('vacia dice si no hay facturas o si la busqueda no encontro', () => {
    expect(listaHistorial([])).toContain('Todavía no hay facturas');
    expect(listaHistorial([], '999')).toContain('No hay facturas con ese número o cliente');
  });
});

describe('detalle y anulacion (RF-29)', () => {
  it('el detalle muestra la identificacion solo si hay', () => {
    expect(detalleHistorial(FACTURA)).not.toContain('RTN');
    expect(detalleHistorial({ ...FACTURA, cliente: { nombre: 'Ana', identificacion: '0501' } })).toContain('RTN o identidad: 0501');
  });

  it('la confirmacion avisa que el producto no vuelve solo al inventario (RN-18)', () => {
    const texto = textoConfirmarAnular(FACTURA);
    expect(texto).toContain('¿Anular la factura 00769 de Ana Pérez?');
    expect(texto).toContain('no regresan solos al inventario');
  });
});
