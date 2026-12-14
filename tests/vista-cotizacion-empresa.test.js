import { describe, it, expect } from 'vitest';
import {
  avisosCotizacion,
  lineaCotizacion,
  lineasCotizacion,
  resumenCotizacion,
  textoConvertir,
  textoEnLaHoja
} from '../assets/js/adaptadores/entrada/vista-cotizacion-empresa.js';
import { formatearMoneda } from '../assets/js/utils.js';

const DEL_INVENTARIO = { id: 'producto-p2', productoId: 'p2', nombre: 'Logitech G203', cantidad: 2, precio: 760, descuento: 0, llevaIsv: true };
const A_MANO = { id: 'mano-1', productoId: null, nombre: '', cantidad: 1, precio: Number.NaN, descuento: 0, llevaIsv: true };

describe('lineaCotizacion (RF-39)', () => {
  it('del inventario: nombre fijo con su etiqueta y sus campos', () => {
    const html = lineaCotizacion(DEL_INVENTARIO, { precio_sin_isv: 660.87, subtotal: 1321.74 });
    expect(html).toContain('Del inventario');
    expect(html).toContain('data-campo="cantidad"');
    expect(html).toContain('data-campo="precio"');
    expect(html).toContain('data-campo="llevaIsv" checked');
  });

  it('escrita a mano: el nombre es un campo, y un precio a medio escribir sale vacio', () => {
    const html = lineaCotizacion(A_MANO, undefined);
    expect(html).toContain('data-campo="nombre"');
    expect(html).not.toContain('NaN');
    expect(html).toContain('Escribe cantidad y precio.');
  });

  it('cada campo tiene su etiqueta y el boton de quitar dice que quita', () => {
    const html = lineaCotizacion(DEL_INVENTARIO, undefined);
    expect(html).toContain('<label class="campo__etiqueta" for="cantidad-producto-p2">');
    expect(html).toContain('aria-label="Quitar Logitech G203"');
  });

  it('escapa lo escrito', () => {
    expect(lineaCotizacion({ ...A_MANO, nombre: '"><script>' }, undefined)).not.toContain('"><script>');
  });

  it('sin lineas, una indicacion', () => {
    expect(lineasCotizacion([], [])).toContain('agrega uno escrito a mano');
  });
});

describe('textoEnLaHoja y resumenCotizacion (RN-49)', () => {
  it('dice lo que va a salir impreso para la linea', () => {
    expect(textoEnLaHoja({ precio_sin_isv: 2600, subtotal: 2600 })).toBe(`En la hoja: ${formatearMoneda(2600)} c/u · subtotal ${formatearMoneda(2600)}`);
  });

  it('el descuento general aparece solo si hay, y dice que es sin ISV', () => {
    expect(resumenCotizacion({ subtotal: 100, descuento: 0, isv: 15, total: 115 })).not.toContain('Descuento');
    expect(resumenCotizacion({ subtotal: 100, descuento: 10, isv: 15, total: 105 })).toContain('Descuento (sin ISV)');
  });
});

describe('textoConvertir (RN-53)', () => {
  const borrador = { cliente: { nombre: 'INDISA' }, lineas: [{}, {}] };

  it('dice cuantos productos pasan y para quien', () => {
    expect(textoConvertir({ borrador, fuera: [], sinDescuentoGeneral: false }, false))
      .toBe('Se abre una factura para INDISA con 2 productos del inventario, al precio de hoy.');
  });

  it('avisa lo que no pasa y si reemplaza una factura pendiente', () => {
    const texto = textoConvertir({ borrador: { ...borrador, lineas: [{}] }, fuera: ['Monitor ACER', ''], sinDescuentoGeneral: true }, true);
    expect(texto).toContain('1 producto del inventario');
    expect(texto).toContain('Monitor ACER, sin nombre');
    expect(texto).toContain('El descuento general no pasa');
    expect(texto).toContain('se reemplaza');
  });
});

describe('avisosCotizacion', () => {
  it('sin errores nada; con errores, la lista sin repetidos', () => {
    expect(avisosCotizacion([])).toBe('');
    expect(avisosCotizacion(['A', 'A', '<b>'])).toBe('<p class="factura__avisos-titulo">Revisa antes de imprimir</p><ul><li>A</li><li>&lt;b&gt;</li></ul>');
  });
});
