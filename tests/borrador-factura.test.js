import { describe, it, expect } from 'vitest';
import { facturaConAlgoEscrito, lineasVigentes } from '../assets/js/dominio/borrador-factura.js';
import {
  descartarBorradorFactura,
  guardarBorradorFactura,
  recuperarBorradorFactura
} from '../assets/js/casos-de-uso/borrador-factura.js';

const VACIO = { clave: 'c1', cliente: { nombre: '', identificacion: '' }, lineas: [], pagos: [] };
const LATITUDE = { id: 'p1', nombre: 'Latitude 7420', marca: 'Dell', precio: 10500, stock: 2 };
const THINKPAD = { id: 'p2', nombre: 'ThinkPad T480s', marca: 'Lenovo', precio: 8900, stock: 0 };
const LINEA = {
  productoId: 'p1', descripcion: 'Latitude 7420', marca: 'Dell', precio: 9999,
  cantidad: 2, descuento: 500, numeroSerie: 'SN-1', existencias: 5
};

function almacenFalso(inicial = null) {
  let guardado = inicial;
  return {
    leer: async () => guardado,
    guardar: async (borrador) => {
      guardado = borrador;
    },
    borrar: async () => {
      guardado = null;
    },
    actual: () => guardado
  };
}

describe('facturaConAlgoEscrito', () => {
  it('una factura recien abierta no tiene nada escrito', () => {
    expect(facturaConAlgoEscrito(VACIO)).toBe(false);
  });

  it('espacios sueltos no cuentan como escrito', () => {
    expect(facturaConAlgoEscrito({ ...VACIO, cliente: { nombre: '   ', identificacion: ' ' } })).toBe(false);
  });

  it.each([
    ['el nombre del cliente', { cliente: { nombre: 'Ana' } }],
    ['la identificacion', { cliente: { identificacion: '0501' } }],
    ['un producto', { lineas: [LINEA] }],
    ['una forma de pago', { pagos: [{ metodo: 'efectivo', monto: '' }] }]
  ])('con %s ya hay algo escrito', (_, cambio) => {
    expect(facturaConAlgoEscrito({ ...VACIO, ...cambio })).toBe(true);
  });
});

describe('lineasVigentes', () => {
  it('pone precio y existencias de hoy y conserva lo que escribio Julio', () => {
    const { lineas, quitados } = lineasVigentes([LINEA], [LATITUDE]);
    expect(quitados).toEqual([]);
    expect(lineas).toEqual([
      { ...LINEA, precio: 10500, existencias: 2 }
    ]);
  });

  it('quita lo que se agoto o ya no existe y dice que fue', () => {
    const agotado = { ...LINEA, productoId: 'p2', descripcion: 'ThinkPad T480s' };
    const borrado = { ...LINEA, productoId: 'p9', descripcion: 'Producto borrado' };
    const { lineas, quitados } = lineasVigentes([LINEA, agotado, borrado], [LATITUDE, THINKPAD]);
    expect(lineas.map((linea) => linea.productoId)).toEqual(['p1']);
    expect(quitados).toEqual(['ThinkPad T480s', 'Producto borrado']);
  });

  it('sin lineas no hay nada que revisar', () => {
    expect(lineasVigentes([], [LATITUDE])).toEqual({ lineas: [], quitados: [] });
  });
});

describe('guardar, recuperar y descartar el borrador de la factura', () => {
  it('guarda solo si hay algo escrito', async () => {
    const almacen = almacenFalso({ ...VACIO, lineas: [LINEA] });
    await guardarBorradorFactura(VACIO, almacen);
    expect(almacen.actual()).toBeNull();
    await guardarBorradorFactura({ ...VACIO, lineas: [LINEA] }, almacen);
    expect(almacen.actual().lineas).toHaveLength(1);
  });

  it('recupera con la misma clave y las lineas revisadas', async () => {
    const almacen = almacenFalso({ ...VACIO, clave: 'clave-vieja', lineas: [LINEA] });
    const recuperado = await recuperarBorradorFactura(almacen, [LATITUDE]);
    expect(recuperado.borrador.clave).toBe('clave-vieja');
    expect(recuperado.borrador.lineas[0].precio).toBe(10500);
    expect(recuperado.quitados).toEqual([]);
  });

  it('sin borrador, o con uno sin clave, no recupera nada', async () => {
    expect(await recuperarBorradorFactura(almacenFalso(), [LATITUDE])).toBeNull();
    expect(await recuperarBorradorFactura(almacenFalso({ lineas: [LINEA] }), [LATITUDE])).toBeNull();
  });

  it('descartar lo borra', async () => {
    const almacen = almacenFalso({ ...VACIO, lineas: [LINEA] });
    await descartarBorradorFactura(almacen);
    expect(almacen.actual()).toBeNull();
  });
});
