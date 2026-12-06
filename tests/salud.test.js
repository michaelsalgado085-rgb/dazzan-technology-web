import { describe, it, expect } from 'vitest';
import { conCache, respuestaDeSalud, revisarBaseDeDatos } from '../api/_salud.js';
import handler from '../api/health.js';

const CONEXION = { URL: 'https://ejemplo.supabase.co', CLAVE_PUBLICA: 'clave-publica' };

// Un reloj falso: devuelve las marcas en orden, una por llamada.
function relojDe(...marcas) {
  const lista = [...marcas];
  return () => lista.shift();
}

describe('revisarBaseDeDatos', () => {
  it('si la base contesta, esta ok y dice cuanto tardo', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true, status: 200 });
    const resultado = await revisarBaseDeDatos({ obtener, conexion: CONEXION, ahora: relojDe(1000, 1040) });
    expect(resultado).toEqual({ estado: 'ok', latencia_ms: 40 });
    expect(pedidas[0].url).toBe('https://ejemplo.supabase.co/rest/v1/categorias?select=id&limit=1');
    expect(pedidas[0].opciones.headers).toEqual({ apikey: 'clave-publica' });
    expect(pedidas[0].opciones.signal).toBeInstanceOf(AbortSignal);
  });

  it('si la base contesta con error, esta caida y dice el codigo', async () => {
    const obtener = async () => ({ ok: false, status: 540 });
    const resultado = await revisarBaseDeDatos({ obtener, conexion: CONEXION, ahora: relojDe(0, 15) });
    expect(resultado).toEqual({ estado: 'caida', latencia_ms: 15, detalle: 'Supabase respondio 540' });
  });

  it('si no contesta a tiempo, esta caida por tiempo', async () => {
    const vencido = Object.assign(new Error('timeout'), { name: 'TimeoutError' });
    const obtener = async () => Promise.reject(vencido);
    const resultado = await revisarBaseDeDatos({ obtener, conexion: CONEXION, ahora: relojDe(0, 3000), limite: 3000 });
    expect(resultado).toEqual({ estado: 'caida', latencia_ms: 3000, detalle: 'sin respuesta en 3000 ms' });
  });

  it('sin red, esta caida sin conexion', async () => {
    const obtener = async () => Promise.reject(new TypeError('fetch failed'));
    const resultado = await revisarBaseDeDatos({ obtener, conexion: CONEXION, ahora: relojDe(0, 2) });
    expect(resultado.detalle).toBe('sin conexion');
  });
});

describe('respuestaDeSalud', () => {
  const SERVICIO = { servicio: 'dazzan-technology-web', version: '0.2.0' };

  it('con la base bien: 200 y estado ok', () => {
    const { codigo, cuerpo } = respuestaDeSalud({ estado: 'ok', latencia_ms: 40 }, SERVICIO);
    expect(codigo).toBe(200);
    expect(cuerpo).toEqual({ estado: 'ok', ...SERVICIO, dependencias: { base_de_datos: { estado: 'ok', latencia_ms: 40 } } });
  });

  it('con la base caida: 503 y estado degradado', () => {
    const { codigo, cuerpo } = respuestaDeSalud({ estado: 'caida', latencia_ms: 3000, detalle: 'x' }, SERVICIO);
    expect(codigo).toBe(503);
    expect(cuerpo.estado).toBe('degradado');
    expect(cuerpo.dependencias.base_de_datos.estado).toBe('caida');
  });
});

describe('handler de /api/health', () => {
  it('responde JSON sin cache, con el codigo que decide la salud', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true, status: 200 });
    const enviado = { cabeceras: {} };
    const respuesta = {
      setHeader: (nombre, valor) => {
        enviado.cabeceras[nombre] = valor;
      },
      status(codigo) {
        enviado.codigo = codigo;
        return this;
      },
      json: (cuerpo) => {
        enviado.cuerpo = cuerpo;
      }
    };
    try {
      await handler({}, respuesta);
    } finally {
      globalThis.fetch = original;
    }
    expect(enviado.codigo).toBe(200);
    expect(enviado.cabeceras['Cache-Control']).toBe('no-store');
    expect(enviado.cuerpo).toMatchObject({ estado: 'ok', servicio: 'dazzan-technology-web' });
    expect(enviado.cuerpo.dependencias.base_de_datos.estado).toBe('ok');
  });
});

function contador() {
  let veces = 0;
  return { revisar: async () => ({ vez: ++veces }), veces: () => veces };
}

describe('conCache (ADR-006)', () => {
  it('dentro de la vigencia no vuelve a consultar la base', async () => {
    let ahora = 0;
    const base = contador();
    const revisar = conCache(base.revisar, { vigenciaMs: 10000, ahora: () => ahora });
    await revisar();
    ahora = 9999;
    expect(await revisar()).toEqual({ vez: 1 });
    expect(base.veces()).toBe(1);
  });

  it('al vencer, consulta de nuevo', async () => {
    let ahora = 0;
    const base = contador();
    const revisar = conCache(base.revisar, { vigenciaMs: 10000, ahora: () => ahora });
    await revisar();
    ahora = 10000;
    expect(await revisar()).toEqual({ vez: 2 });
  });

  it('muchas visitas a la vez esperan una sola consulta', async () => {
    const base = contador();
    const revisar = conCache(base.revisar, { vigenciaMs: 10000, ahora: () => 0 });
    await Promise.all(Array.from({ length: 50 }, () => revisar()));
    expect(base.veces()).toBe(1);
  });
});
