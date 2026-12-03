import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ARCHIVO_INSTALACION,
  armarInstalacion,
  leerMigraciones,
  migracionesEnOrden
} from '../scripts/armar-instalacion.js';

describe('migracionesEnOrden', () => {
  it('ordena por numero y deja fuera lo que no es una migracion', () => {
    expect(migracionesEnOrden(['010_b.sql', 'README.md', '002_a.sql', '001_x.sql', 'notas.sql'])).toEqual([
      '001_x.sql',
      '002_a.sql',
      '010_b.sql'
    ]);
  });

  it('sin migraciones devuelve una lista vacia', () => {
    expect(migracionesEnOrden([])).toEqual([]);
  });
});

describe('armarInstalacion', () => {
  it('junta las migraciones en el orden recibido, cada una con su nombre', () => {
    const sql = armarInstalacion([
      { nombre: '001_a.sql', contenido: 'select 1;\n\n' },
      { nombre: '002_b.sql', contenido: 'select 2;' }
    ]);
    expect(sql.indexOf('-- ===== 001_a.sql =====\nselect 1;')).toBeGreaterThan(0);
    expect(sql.indexOf('001_a.sql')).toBeLessThan(sql.indexOf('002_b.sql'));
    expect(sql).toContain('no editarlo a mano');
  });

  it('el resultado no depende de si el archivo trae finales de linea de Windows', () => {
    const conWindows = armarInstalacion([{ nombre: '001_a.sql', contenido: 'select 1;\r\nselect 2;\r\n' }]);
    expect(conWindows).not.toContain('\r');
    expect(conWindows).toContain('select 1;\nselect 2;');
  });
});

describe('supabase/instalacion-completa.sql', () => {
  // Si alguien agrega una migracion y olvida correr npm run db:instalacion,
  // CI falla aqui en vez de dejar una instalacion incompleta.
  it('esta al dia con las migraciones', () => {
    const guardado = readFileSync(ARCHIVO_INSTALACION, 'utf8').replace(/\r\n/g, '\n');
    expect(guardado).toBe(armarInstalacion(leerMigraciones()));
  });

  it('incluye todas las migraciones', () => {
    const nombres = leerMigraciones().map(({ nombre }) => nombre);
    expect(nombres.length).toBeGreaterThanOrEqual(10);
    expect(nombres[0]).toBe('001_tablas.sql');
  });
});
