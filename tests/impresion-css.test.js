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

describe('impresion en papel blanco', () => {
  it('al imprimir el fondo es blanco tambien en el body del panel', () => {
    expect(bloqueImpresion).toMatch(/body\.panel\s*{[^}]*background:\s*#fff !important/);
  });

  it('las hojas tienen fondo blanco propio', () => {
    expect(impresion).toMatch(/\.hoja {[^}]*background: #fff;/);
    expect(leer('hoja-cotizacion.css')).toMatch(/\.cotizacion-hoja {[^}]*background: #fff;/);
  });
});
