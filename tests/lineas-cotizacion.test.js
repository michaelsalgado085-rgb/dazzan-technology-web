import { describe, it, expect } from 'vitest';
import {
  agregarEscrita,
  agregarProducto,
  cambiarLinea,
  convertirEnFactura,
  cotizacionConAlgoEscrito,
  lineaDesdeProducto,
  quitarLinea
} from '../assets/js/dominio/lineas-cotizacion.js';

const LAPTOP = { id: 'p1', nombre: 'Dell Latitude 5420', marca: 'Dell', condicion: 'usado', precio: 16900, stock: 0 };
const MOUSE = { id: 'p2', nombre: 'Logitech G203', marca: 'Logitech', condicion: 'nuevo', precio: 760, stock: 10 };

describe('agregar productos a la cotizacion (RF-39)', () => {
  it('un producto entra con su precio, una unidad y el ISV segun su condicion (RN-50)', () => {
    expect(lineaDesdeProducto(LAPTOP)).toMatchObject({ productoId: 'p1', nombre: 'Dell Latitude 5420', cantidad: 1, precio: 16900, llevaIsv: false });
    expect(lineaDesdeProducto(MOUSE).llevaIsv).toBe(true);
  });

  it('agotado tambien se cotiza: no es una venta', () => {
    expect(agregarProducto([], LAPTOP).lineas).toHaveLength(1);
  });

  it('el mismo producto otra vez suma una unidad', () => {
    const { lineas } = agregarProducto(agregarProducto([], MOUSE).lineas, MOUSE);
    expect(lineas).toHaveLength(1);
    expect(lineas[0].cantidad).toBe(2);
  });

  it('con 20 productos no entra otro y avisa', () => {
    const llenas = Array.from({ length: 20 }, (_, i) => ({ id: `mano-${i}`, productoId: null }));
    expect(agregarProducto(llenas, MOUSE)).toEqual({ lineas: llenas, aviso: 'Máximo 20 productos por cotización.' });
    expect(agregarEscrita(llenas, 'x').aviso).toBe('Máximo 20 productos por cotización.');
  });

  it('una linea escrita a mano empieza vacia y con ISV', () => {
    const [linea] = agregarEscrita([], 'a').lineas;
    expect(linea).toMatchObject({ id: 'mano-a', productoId: null, nombre: '', cantidad: 1, llevaIsv: true });
    expect(Number.isNaN(linea.precio)).toBe(true);
  });
});

describe('cambiar y quitar lineas', () => {
  const lineas = [lineaDesdeProducto(LAPTOP), lineaDesdeProducto(MOUSE)];

  it('cambia solo la linea pedida y no toca la lista original', () => {
    const cambiadas = cambiarLinea(lineas, 'producto-p2', { cantidad: 3 });
    expect(cambiadas[1].cantidad).toBe(3);
    expect(lineas[1].cantidad).toBe(1);
  });

  it('quita por id', () => {
    expect(quitarLinea(lineas, 'producto-p1').map((linea) => linea.id)).toEqual(['producto-p2']);
  });
});

describe('cotizacionConAlgoEscrito (RN-53)', () => {
  it('vacia no; con empresa, RTN o productos si', () => {
    expect(cotizacionConAlgoEscrito({ cliente: { empresa: ' ' }, lineas: [] })).toBe(false);
    expect(cotizacionConAlgoEscrito({ cliente: { empresa: 'INDISA' } })).toBe(true);
    expect(cotizacionConAlgoEscrito({ cliente: { rtn: '0501' } })).toBe(true);
    expect(cotizacionConAlgoEscrito({ lineas: [{}] })).toBe(true);
  });
});

describe('convertirEnFactura (RN-53)', () => {
  const cotizacion = {
    cliente: { empresa: 'INDISA', rtn: '05019025261504' },
    lineas: [{ ...lineaDesdeProducto(MOUSE), cantidad: 2, descuento: 50 }, { id: 'mano-1', productoId: null, nombre: 'Monitor ACER' }],
    descuentoGeneral: 0
  };

  it('deja un borrador de factura con la empresa y los productos del inventario', () => {
    expect(convertirEnFactura(cotizacion, 'clave-1').borrador).toEqual({
      clave: 'clave-1',
      cliente: { nombre: 'INDISA', identificacion: '05019025261504' },
      lineas: [
        { productoId: 'p2', cantidad: 2, descuento: 50, descripcion: 'Logitech G203', numeroSerie: '' },
        // RN-56: desde el 15 de diciembre lo escrito a mano tambien pasa.
        { productoId: 'a-mano-1', aMano: true, categoria: '', marca: '', descripcion: 'Monitor ACER', detalle: '', precio: Number.NaN, cantidad: 1, descuento: 0, numeroSerie: '' }
      ],
      pagos: []
    });
  });

  it('avisa el descuento general, que no pasa; lo escrito a mano ya no queda fuera (RN-56)', () => {
    expect(convertirEnFactura(cotizacion, 'c').fuera).toEqual([]);
    expect(convertirEnFactura(cotizacion, 'c').sinDescuentoGeneral).toBe(false);
    expect(convertirEnFactura({ ...cotizacion, descuentoGeneral: 100 }, 'c').sinDescuentoGeneral).toBe(true);
  });

  it('sin nada, un borrador vacio', () => {
    expect(convertirEnFactura({}, 'c').borrador.lineas).toEqual([]);
  });
});
