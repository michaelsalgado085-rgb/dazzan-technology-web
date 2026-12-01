import { describe, it, expect } from 'vitest';
import { cambiosAFila, crearConfiguracionSupabase, filaANegocio } from '../assets/js/adaptadores/salida/configuracion-supabase.js';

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
      correo: 'contacto@ejemplo.com',
      whatsapp: '',
      enlaceMapa: '',
      tiktok: '',
      facebook: ''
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

describe('editar los datos del negocio (RF-30)', () => {
  it('leerParaEditar incluye el numero de la proxima factura', async () => {
    const obtener = responder({ ok: true, json: async () => [FILA] });
    const datos = await crearConfiguracionSupabase('t', obtener, CONEXION).leerParaEditar();
    expect(datos.proximaFactura).toBe(770);
  });

  it('cambiosAFila usa los nombres de la base y guarda vacios opcionales como null', () => {
    expect(cambiosAFila({ telefono: '9999-9999', correo: '', proximaFactura: 800 })).toEqual({
      telefono: '9999-9999',
      correo: null,
      proxima_factura: 800
    });
  });

  it('actualiza solo la fila 1 con PATCH y devuelve los datos guardados', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true, json: async () => [{ ...FILA, telefono: '9999-9999' }] });
    const datos = await crearConfiguracionSupabase('token', obtener, CONEXION).actualizar({ telefono: '9999-9999' });
    expect(pedidas[0].url).toBe('https://ejemplo.supabase.co/rest/v1/configuracion?id=eq.1');
    expect(pedidas[0].opciones.method).toBe('PATCH');
    expect(JSON.parse(pedidas[0].opciones.body)).toEqual({ telefono: '9999-9999' });
    expect(datos.telefono).toBe('9999-9999');
  });

});

describe('errores al editar los datos del negocio', () => {
  it('un numero ya usado (23514) es un error de regla con mensaje claro', async () => {
    const obtener = responder({ ok: false, status: 400, json: async () => ({ code: '23514' }) });
    await expect(crearConfiguracionSupabase('t', obtener, CONEXION).actualizar({ proximaFactura: 3 })).rejects.toMatchObject({
      codigo: 'regla',
      message: 'Ese número ya se usó en una factura. Pon uno mayor.'
    });
  });

  it('otro fallo, aunque no traiga cuerpo, es error de red', async () => {
    const obtener = responder({ ok: false, status: 500, json: async () => Promise.reject(new Error('sin cuerpo')) });
    await expect(crearConfiguracionSupabase('t', obtener, CONEXION).actualizar({ telefono: 'x' })).rejects.toMatchObject({ codigo: 'red' });
  });

  it('una restriccion de formato (migracion 009) no se confunde con un numero usado', async () => {
    const cuerpo = { code: '23514', message: 'new row for relation "configuracion" violates check constraint "configuracion_whatsapp_formato"' };
    const obtener = responder({ ok: false, status: 400, json: async () => cuerpo });
    await expect(crearConfiguracionSupabase('t', obtener, CONEXION).actualizar({ whatsapp: '1' })).rejects.toMatchObject({
      codigo: 'regla',
      message: 'La base rechazó el WhatsApp o un link. Revísalos.'
    });
  });
});

describe('contacto de la tienda en la configuracion (migracion 009)', () => {
  it('filaANegocio trae el WhatsApp y los links, vacios si faltan', () => {
    const negocio = filaANegocio({ ...FILA, whatsapp: '31807243', enlace_mapa: 'https://maps.app.goo.gl/x', tiktok: null });
    expect([negocio.whatsapp, negocio.enlaceMapa, negocio.tiktok, negocio.facebook]).toEqual(['31807243', 'https://maps.app.goo.gl/x', '', '']);
  });

  it('cambiosAFila usa enlace_mapa y guarda TikTok y Facebook vacios como null', () => {
    expect(cambiosAFila({ enlaceMapa: 'https://maps.app.goo.gl/x', tiktok: '', facebook: '' })).toEqual({
      enlace_mapa: 'https://maps.app.goo.gl/x',
      tiktok: null,
      facebook: null
    });
  });
});
