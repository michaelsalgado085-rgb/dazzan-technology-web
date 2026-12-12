import { describe, it, expect } from 'vitest';
import { calcularCotizacion, llevaIsvPorDefecto } from '../assets/js/dominio/cotizacion-empresa.js';

// El ejemplo de Julio, con los precios escritos con ISV incluido (RN-49).
const EJEMPLO_JULIO = [
  { nombre: 'CPU iBuyPower Slate 5MR', cantidad: 1, precio: 16500, llevaIsv: false },
  { nombre: 'Monitor ACER 75Hz 24"', cantidad: 1, precio: 2990, llevaIsv: true },
  { nombre: 'Combo Logitech mouse + teclado', cantidad: 1, precio: 563.5, llevaIsv: true }
];

describe('calcularCotizacion: el ejemplo de Julio (RN-49)', () => {
  it('da los mismos numeros que su cotizacion de muestra', () => {
    const resultado = calcularCotizacion(EJEMPLO_JULIO);
    expect(resultado).toMatchObject({ subtotal: 19590, descuento: 0, isv: 463.5, total: 20053.5 });
  });

  it('las lineas con ISV muestran el precio sin ISV; las demas, igual', () => {
    const [cpu, monitor, combo] = calcularCotizacion(EJEMPLO_JULIO).lineas;
    expect(cpu).toMatchObject({ precio_sin_isv: 16500, subtotal: 16500 });
    expect(monitor).toMatchObject({ precio_sin_isv: 2600, subtotal: 2600 });
    expect(combo).toMatchObject({ precio_sin_isv: 490, subtotal: 490 });
  });

  it('el total es lo mismo que suman los precios de la tienda', () => {
    expect(calcularCotizacion(EJEMPLO_JULIO).total).toBe(16500 + 2990 + 563.5);
  });
});

describe('calcularCotizacion: descuentos (RN-49)', () => {
  const LINEAS = [
    { cantidad: 2, precio: 1150, descuento: 100, llevaIsv: true },
    { cantidad: 1, precio: 16900, llevaIsv: false }
  ];

  it('el descuento de la linea baja su subtotal', () => {
    expect(calcularCotizacion(LINEAS).lineas[0].subtotal).toBe(1913.04);
  });

  it('el descuento general baja el total exactamente en lo que se escribio', () => {
    expect(calcularCotizacion(LINEAS).total - calcularCotizacion(LINEAS, 500).total).toBe(500);
  });

  it('se resta antes del ISV: el impuesto baja y todo cuadra', () => {
    const sin = calcularCotizacion(LINEAS);
    const con = calcularCotizacion(LINEAS, 500);
    expect(con.isv).toBeLessThan(sin.isv);
    expect(Math.round((con.subtotal - con.descuento + con.isv) * 100)).toBe(Math.round(con.total * 100));
  });

  it('un descuento general mayor que el total deja el total en cero', () => {
    expect(calcularCotizacion(LINEAS, 999999).total).toBe(0);
  });
});

describe('calcularCotizacion: limites', () => {
  it('sin lineas todo es cero', () => {
    expect(calcularCotizacion([])).toEqual({ lineas: [], subtotal: 0, descuento: 0, isv: 0, total: 0 });
  });

  it('sin lineas con ISV no hay impuesto', () => {
    expect(calcularCotizacion([{ cantidad: 3, precio: 390, llevaIsv: false }]).isv).toBe(0);
  });

  it('centavos que no dividen exacto siguen cuadrando', () => {
    const lineas = [{ cantidad: 3, precio: 333.33, llevaIsv: true }, { cantidad: 7, precio: 99.99, llevaIsv: true }];
    const r = calcularCotizacion(lineas, 10.01);
    expect(Math.round((r.subtotal - r.descuento + r.isv) * 100)).toBe(Math.round(r.total * 100));
  });
});

describe('llevaIsvPorDefecto (RN-50)', () => {
  it('nuevos si, usados no, escritos a mano si', () => {
    expect(llevaIsvPorDefecto({ condicion: 'nuevo' })).toBe(true);
    expect(llevaIsvPorDefecto({ condicion: 'usado' })).toBe(false);
    expect(llevaIsvPorDefecto(null)).toBe(true);
  });
});
