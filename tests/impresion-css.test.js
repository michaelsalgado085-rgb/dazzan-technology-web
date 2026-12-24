import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Lo que Julio vio al imprimir desde su iPhone el 23 de diciembre: la hoja
 * salio gris entera (gasto tinta de mas) y no cabia en la pagina. Estas
 * pruebas cuidan que no vuelva a pasar.
 */

const leer = (archivo) => readFileSync(new URL(`../assets/css/${archivo}`, import.meta.url), 'utf8');
const impresion = leer('impresion.css');
const bloqueImpresion = impresion.slice(impresion.indexOf('@media print'));
const milimetros = (css, propiedad) => Number(css.match(new RegExp(`\\n\\s*${propiedad}:\\s*([\\d.]+)mm`))?.[1]);

describe('impresion en papel blanco', () => {
  it('al imprimir el fondo es blanco tambien en el body del panel', () => {
    expect(bloqueImpresion).toMatch(/body\.panel\s*{[^}]*background:\s*#fff !important/);
  });

  it('las hojas tienen fondo blanco propio', () => {
    expect(impresion).toMatch(/\.hoja {[^}]*background: #fff;/);
    expect(leer('hoja-cotizacion.css')).toMatch(/\.cotizacion-hoja {[^}]*background: #fff;/);
  });
});

describe('las hojas caben en una carta impresa desde el telefono', () => {
  // Carta: 279.4 mm. El iPhone agrega unos 6.35 mm arriba y abajo.
  const ALTO_IMPRIMIBLE = 279.4 - 2 * 6.35;

  for (const [archivo, selector] of [['impresion.css', '.hoja {'], ['hoja-cotizacion.css', '.cotizacion-hoja {']]) {
    it(`${selector} usa un alto minimo que cabe, no un alto fijo que corta`, () => {
      const css = leer(archivo);
      const regla = css.slice(css.indexOf(selector), css.indexOf('}', css.indexOf(selector)));
      expect(milimetros(regla, 'min-height')).toBeLessThan(ALTO_IMPRIMIBLE);
      expect(regla).not.toMatch(/\n\s*height:/);
      expect(regla).not.toMatch(/overflow: hidden/);
    });
  }
});
