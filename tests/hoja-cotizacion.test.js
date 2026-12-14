import { describe, it, expect } from 'vitest';
import { escalaDeHoja, hojaCotizacion } from '../assets/js/adaptadores/entrada/hoja-cotizacion.js';
import { calcularCotizacion } from '../assets/js/dominio/cotizacion-empresa.js';
import { formatearMoneda } from '../assets/js/utils.js';

const EMISOR = { razonSocial: 'DAZZAN, S. DE R.L.', rtn: '05019024076200', telefono: '32751050', correo: 'dazzantech@gmail.com', direccion: 'Barrio Guadalupe' };
const LINEAS = [
  { nombre: 'CPU iBuyPower', cantidad: 1, precio: 16500, llevaIsv: false },
  { nombre: 'Monitor ACER', cantidad: 1, precio: 2990, llevaIsv: true }
];

function hoja({ lineas = LINEAS, descuento = 0, cliente = { empresa: 'INDISA', rtn: '05019025261504' } } = {}) {
  return hojaCotizacion({
    numero: 'COT-0007',
    fecha: new Date(2026, 11, 12),
    validez: new Date(2026, 11, 27),
    cliente,
    emisor: EMISOR,
    calculo: calcularCotizacion(lineas, descuento)
  });
}

describe('escalaDeHoja (RF-39)', () => {
  it('normal hasta 6, compacta hasta 12, minima despues', () => {
    expect([1, 6, 7, 12, 13, 20].map((n) => escalaDeHoja(n))).toEqual(['normal', 'normal', 'compacta', 'compacta', 'minima', 'minima']);
  });
});

describe('hojaCotizacion (RF-39, RN-49, RN-52)', () => {
  it('lleva numero, fechas, cliente, emisor y contacto', () => {
    const html = hoja();
    for (const texto of ['COT-0007', '12/12/2026', '27/12/2026', 'INDISA', '05019025261504', 'DAZZAN, S. DE R.L.', '3275-1050', 'dazzantech@gmail.com', 'Barrio Guadalupe']) {
      expect(html).toContain(texto);
    }
  });

  it('la tabla muestra el precio sin ISV y el impuesto va aparte', () => {
    const html = hoja();
    expect(html).toContain(formatearMoneda(2600));
    expect(html).toContain('Impuestos (15%)');
    expect(html).toContain(formatearMoneda(390));
    expect(html).toContain(formatearMoneda(19490));
  });

  it('el descuento general aparece solo cuando hay', () => {
    expect(hoja()).not.toContain('<dt>Descuento</dt>');
    expect(hoja({ descuento: 100 })).toContain('<dt>Descuento</dt>');
  });

});

describe('hojaCotizacion: notas, vacios y seguridad (RN-52)', () => {
  it('lleva las tres notas de Julio', () => {
    const html = hoja();
    expect(html).toContain('Precios sujetos a existencias.');
    expect(html).toContain('Productos con garantía de 3 meses.');
    expect(html).toContain('efectivo o transferencia');
  });

  it('sin RTN del cliente no deja la linea vacia', () => {
    expect(hoja({ cliente: { empresa: 'INDISA', rtn: '' } })).not.toContain('RTN: </p>');
  });

  it('escapa lo escrito a mano: un nombre no puede meter HTML', () => {
    const html = hoja({ lineas: [{ nombre: '<img src=x onerror=alert(1)>', cantidad: 1, precio: 10, llevaIsv: false }] });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
  });

  it('con muchos productos se achica', () => {
    const muchas = Array.from({ length: 15 }, () => LINEAS[0]);
    expect(hoja({ lineas: muchas })).toContain('cotizacion-hoja--minima');
  });
});
