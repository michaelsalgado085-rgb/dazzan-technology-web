import { describe, it, expect } from 'vitest';
import { crearCotizacionesSupabase } from '../assets/js/adaptadores/salida/cotizaciones-supabase.js';

const CONEXION = { URL: 'https://base.test', CLAVE_PUBLICA: 'publica' };

function red(status, cuerpo, pedidos = []) {
  return async (url, opciones) => {
    pedidos.push({ url, opciones });
    return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
  };
}

describe('crearCotizacionesSupabase.tomarNumero (RN-51)', () => {
  it('pide el numero a la funcion de la base con la sesion', async () => {
    const pedidos = [];
    const numero = await crearCotizacionesSupabase('token-1', red(200, 7, pedidos), CONEXION).tomarNumero();
    expect(numero).toBe(7);
    expect(pedidos[0].url).toBe('https://base.test/rest/v1/rpc/tomar_numero_cotizacion');
    expect(pedidos[0].opciones.method).toBe('POST');
    expect(pedidos[0].opciones.headers.Authorization).toBe('Bearer token-1');
  });

  it('sin permiso explica que hay que volver a entrar', async () => {
    const cotizaciones = crearCotizacionesSupabase('t', red(403, { code: '42501' }), CONEXION);
    await expect(cotizaciones.tomarNumero()).rejects.toMatchObject({ codigo: 'sesion' });
  });

  it('una falla de red o una respuesta rara no inventa un numero', async () => {
    await expect(crearCotizacionesSupabase('t', red(500, {}), CONEXION).tomarNumero()).rejects.toMatchObject({ codigo: 'red' });
    await expect(crearCotizacionesSupabase('t', red(200, 'x'), CONEXION).tomarNumero()).rejects.toMatchObject({ codigo: 'red' });
  });
});
