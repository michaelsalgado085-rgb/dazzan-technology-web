import { describe, it, expect } from 'vitest';
import { argumentosCarga, SCRIPT_CARGA } from '../scripts/carga.js';

const ESTADO = { API_URL: 'http://127.0.0.1:44321', PUBLISHABLE_KEY: 'sb_publishable_local' };

describe('argumentosCarga', () => {
  it('pasa a k6 la URL y la clave del Supabase local', () => {
    expect(argumentosCarga(ESTADO)).toEqual([
      'run', '--no-usage-report', '-e', 'SUPABASE_URL=http://127.0.0.1:44321', '-e', 'SUPABASE_CLAVE=sb_publishable_local', SCRIPT_CARGA
    ]);
  });

  it('acepta localhost y la clave anon de versiones viejas del CLI', () => {
    const argumentos = argumentosCarga({ API_URL: 'http://localhost:54321', ANON_KEY: 'anon' });
    expect(argumentos).toContain('SUPABASE_CLAVE=anon');
  });

  it('se niega a correr contra la base real de Julio', () => {
    expect(() => argumentosCarga({ ...ESTADO, API_URL: 'https://zcohmefgobkrmmxizcsr.supabase.co' })).toThrow(/solo corre contra Docker/);
  });

  it('se niega si no llega URL', () => {
    expect(() => argumentosCarga({ PUBLISHABLE_KEY: 'x' })).toThrow(/solo corre contra Docker/);
  });

  it('se niega si no hay clave', () => {
    expect(() => argumentosCarga({ API_URL: 'http://127.0.0.1:44321' })).toThrow(/clave pública/);
  });
});
