import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { contenidoEntornoLocal, leerEstado } from '../scripts/entorno-docker.js';
import { ENTORNO } from '../assets/js/entorno.js';

const ESTADO = { API_URL: 'http://127.0.0.1:54321', PUBLISHABLE_KEY: 'sb_publishable_local', ANON_KEY: 'jwt-anon' };

// Importa el texto generado como un modulo de verdad, igual que el navegador.
async function importarTexto(texto) {
  return import(`data:text/javascript,${encodeURIComponent(texto)}`);
}

describe('leerEstado', () => {
  it('lee el JSON aunque el CLI imprima avisos alrededor', () => {
    expect(leerEstado(`Aviso: algo\n${JSON.stringify(ESTADO)}\nlisto`)).toEqual(ESTADO);
  });

  it('sin JSON explica que Supabase local no esta corriendo', () => {
    expect(() => leerEstado('')).toThrow('npx supabase start');
    expect(() => leerEstado('Error: docker no responde')).toThrow('¿Está corriendo?');
  });
});

describe('contenidoEntornoLocal', () => {
  it('apunta al Supabase local con la clave publicable', async () => {
    const { ENTORNO: local } = await importarTexto(contenidoEntornoLocal(ESTADO));
    expect(local).toEqual({ SUPABASE_URL: 'http://127.0.0.1:54321', SUPABASE_CLAVE_PUBLICA: 'sb_publishable_local' });
  });

  it('con un CLI anterior usa la clave anon', async () => {
    const { ENTORNO: local } = await importarTexto(contenidoEntornoLocal({ API_URL: ESTADO.API_URL, ANON_KEY: 'jwt-anon' }));
    expect(local.SUPABASE_CLAVE_PUBLICA).toBe('jwt-anon');
  });

  it('tiene las mismas claves que el entorno real, para reemplazarlo sin romper nada', async () => {
    const { ENTORNO: local } = await importarTexto(contenidoEntornoLocal(ESTADO));
    expect(Object.keys(local)).toEqual(Object.keys(ENTORNO));
  });

  it('sin URL o sin clave se detiene en vez de escribir un archivo roto', () => {
    expect(() => contenidoEntornoLocal({ API_URL: ESTADO.API_URL })).toThrow('clave pública');
    expect(() => contenidoEntornoLocal({ PUBLISHABLE_KEY: 'x' })).toThrow('API_URL');
  });
});

describe('compose.yaml', () => {
  it('pone el entorno local encima de assets/js/entorno.js', () => {
    const compose = readFileSync('compose.yaml', 'utf8');
    expect(compose).toContain('./docker/entorno-local.js:/usr/share/nginx/html/assets/js/entorno.js:ro');
  });
});
