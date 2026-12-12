import { describe, it, expect } from 'vitest';
import { idDePeticion, lineaDeRegistro, registrar } from '../api/_registro.js';
import handler from '../api/avisos.js';

const MOMENTO = new Date('2026-12-12T06:00:00Z');

describe('lineaDeRegistro (modulo 8, logs JSON)', () => {
  it('una linea JSON con momento, nivel y los campos pedidos', () => {
    const linea = lineaDeRegistro({ evento: 'salud', ruta: '/api/health', estado: 200, duracion_ms: 12 }, MOMENTO);
    expect(JSON.parse(linea)).toEqual({
      momento: '2026-12-12T06:00:00.000Z', nivel: 'info', evento: 'salud', ruta: '/api/health', estado: 200, duracion_ms: 12
    });
    expect(linea).not.toContain('\n');
  });

  it('el nivel sale del codigo HTTP: 4xx aviso, 5xx error', () => {
    expect(JSON.parse(lineaDeRegistro({ estado: 401 }, MOMENTO)).nivel).toBe('aviso');
    expect(JSON.parse(lineaDeRegistro({ estado: 503 }, MOMENTO)).nivel).toBe('error');
  });

  it('recorta los textos largos: un log nunca crece sin limite', () => {
    const linea = JSON.parse(lineaDeRegistro({ estado: 503, error: 'x'.repeat(500) }, MOMENTO, 200));
    expect(linea.error).toHaveLength(200);
  });

  it('descarta objetos, listas y vacios, para no volcar datos por descuido', () => {
    const linea = JSON.parse(lineaDeRegistro({ estado: 200, cliente: { correo: 'a@b.com' }, lista: [1], nada: null, id: undefined }, MOMENTO));
    expect(Object.keys(linea)).toEqual(['momento', 'nivel', 'estado']);
  });
});

describe('registrar e idDePeticion', () => {
  it('escribe una linea por llamada', () => {
    const lineas = [];
    registrar({ evento: 'x', estado: 200 }, { escribir: (linea) => lineas.push(linea), ahora: () => MOMENTO });
    expect(lineas).toHaveLength(1);
  });

  it('toma el id que Vercel le pone a la peticion, o nada', () => {
    expect(idDePeticion({ headers: { 'x-vercel-id': 'iad1::abc' } })).toBe('iad1::abc');
    expect(idDePeticion({})).toBeUndefined();
  });
});

function respuestaFalsa() {
  return { setHeader() {}, status() { return this; }, json() {} };
}

describe('/api/avisos deja su linea de registro', () => {
  it('con el codigo, los conteos y el id, sin el secreto', async () => {
    const lineas = [];
    const obtener = async () => ({ ok: true, status: 200, json: async () => [] });
    const peticion = { method: 'POST', headers: { authorization: 'Bearer s3', 'x-vercel-id': 'iad1::xyz' } };
    const entorno = { AVISOS_SECRETO: 's3', SUPABASE_SECRET_KEY: 'sb', RESEND_API_KEY: 're' };
    await handler(peticion, respuestaFalsa(), { entorno, obtener, escribir: (linea) => lineas.push(linea) });
    const registro = JSON.parse(lineas[0]);
    expect(registro).toMatchObject({ evento: 'avisos', estado: 200, tomados: 0, enviado: 0, id: 'iad1::xyz' });
    expect(lineas[0]).not.toContain('s3');
  });
});
