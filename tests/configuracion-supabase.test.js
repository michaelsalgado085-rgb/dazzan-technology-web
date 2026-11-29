import { describe, it, expect } from 'vitest';
import { crearConfiguracionSupabase, filaANegocio } from '../assets/js/adaptadores/salida/configuracion-supabase.js';

const CONEXION = { URL: 'https://ejemplo.supabase.co', CLAVE_PUBLICA: 'clave' };
const FILA = {
  id: 1,
  razon_social: 'DAZZAN S. de R.L.',
  nombre_comercial: 'Dazzan Technology',
  rtn: '05019024076200',
  direccion: 'Barrio Guadalupe, San Pedro Sula',
  telefono: '+504 3180-7243',
  instagram: 'dazzantech',
  correo: 'contacto@ejemplo.com',
  proxima_factura: 770,
  cai: null,
  rango_autorizado: null,
  fecha_limite_emision: null
};
const responder = (respuesta) => async () => respuesta;

describe('filaANegocio', () => {
  it('traduce los nombres de las columnas', () => {
    expect(filaANegocio(FILA)).toEqual({
      razonSocial: 'DAZZAN S. de R.L.',
      nombreComercial: 'Dazzan Technology',
      rtn: '05019024076200',
      direccion: 'Barrio Guadalupe, San Pedro Sula',
      telefono: '+504 3180-7243',
      instagram: 'dazzantech',
      correo: 'contacto@ejemplo.com'
    });
  });

  it('sin correo ni RTN quedan vacios, no undefined', () => {
    const negocio = filaANegocio({ ...FILA, correo: null, rtn: null });
    expect([negocio.correo, negocio.rtn]).toEqual(['', '']);
  });

  it('no deja pasar el numero de la proxima factura: no se imprime', () => {
    expect(filaANegocio(FILA)).not.toHaveProperty('proximaFactura');
  });
});

describe('configuracion en Supabase', () => {
  it('lee la unica fila con el token', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true, json: async () => [FILA] });
    const negocio = await crearConfiguracionSupabase('token', obtener, CONEXION).leer();
    expect(negocio.razonSocial).toBe('DAZZAN S. de R.L.');
    expect(pedidas[0].opciones.headers.Authorization).toBe('Bearer token');
  });

  it('sin fila es un error claro', async () => {
    const obtener = responder({ ok: true, json: async () => [] });
    await expect(crearConfiguracionSupabase('t', obtener, CONEXION).leer()).rejects.toMatchObject({ codigo: 'sin-configuracion' });
  });

  it('una respuesta fallida es error de red', async () => {
    const obtener = responder({ ok: false, status: 500 });
    await expect(crearConfiguracionSupabase('t', obtener, CONEXION).leer()).rejects.toMatchObject({ codigo: 'red' });
  });
});
