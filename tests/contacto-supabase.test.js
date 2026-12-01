import { describe, it, expect } from 'vitest';
import { crearContactoSupabase, filaAContacto } from '../assets/js/adaptadores/salida/contacto-supabase.js';

const CONEXION = { URL: 'https://ejemplo.supabase.co', CLAVE_PUBLICA: 'clave-publica' };
const FILA = {
  direccion: 'Barrio Guadalupe',
  whatsapp: '31807243',
  enlace_mapa: 'https://maps.app.goo.gl/x',
  instagram: 'https://www.instagram.com/dazzantech/',
  tiktok: null,
  facebook: 'https://www.facebook.com/dazzan'
};

describe('crearContactoSupabase', () => {
  it('llama contacto_publico con la clave publica y traduce los nombres', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true, json: async () => FILA });
    const contacto = await crearContactoSupabase(obtener, CONEXION).leer();
    expect(pedidas[0].url).toBe('https://ejemplo.supabase.co/rest/v1/rpc/contacto_publico');
    expect(pedidas[0].opciones.headers).toEqual({ apikey: 'clave-publica' });
    expect(contacto).toEqual(filaAContacto(FILA));
    expect(contacto.enlaceMapa).toBe('https://maps.app.goo.gl/x');
  });

  it('si la base responde con error, avisa con un error', async () => {
    const obtener = async () => ({ ok: false, status: 404 });
    await expect(crearContactoSupabase(obtener, CONEXION).leer()).rejects.toThrow('404');
  });

  it('si no hay fila de configuracion, avisa con un error', async () => {
    const obtener = async () => ({ ok: true, json: async () => null });
    await expect(crearContactoSupabase(obtener, CONEXION).leer()).rejects.toThrow('Faltan');
  });
});
