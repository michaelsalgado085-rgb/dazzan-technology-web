import { describe, it, expect } from 'vitest';
import { crearAvisosSupabase } from '../assets/js/adaptadores/salida/avisos-supabase.js';
import { marcarAvisoRevisado, verAvisosFallidos } from '../assets/js/casos-de-uso/avisos-fallidos.js';
import { listaAvisosFallidos } from '../assets/js/adaptadores/entrada/vista-avisos.js';

const CONEXION = { URL: 'https://x.supabase.co', CLAVE_PUBLICA: 'publica' };

function obtenerFalso(cuerpo = [], ok = true) {
  const pedidas = [];
  const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok, status: ok ? 200 : 500, json: async () => cuerpo });
  return { pedidas, obtener };
}

describe('avisos fallidos en el panel (RN-45)', () => {
  it('lee solo los fallidos, con el token del administrador', async () => {
    const { pedidas, obtener } = obtenerFalso([{ id: 'a1', producto: 'Dell Latitude', estado: 'fallido' }]);
    const avisos = await verAvisosFallidos(crearAvisosSupabase('token', obtener, CONEXION));
    expect(avisos).toEqual([{ id: 'a1', producto: 'Dell Latitude' }]);
    expect(pedidas[0].url).toBe('https://x.supabase.co/rest/v1/avisos?estado=eq.fallido&select=id,producto&order=creado_en');
    expect(pedidas[0].opciones.headers.Authorization).toBe('Bearer token');
  });

  it('"Entendido" lo marca revisado', async () => {
    const { pedidas, obtener } = obtenerFalso();
    await marcarAvisoRevisado(crearAvisosSupabase('token', obtener, CONEXION), 'a1');
    expect(pedidas[0].url).toBe('https://x.supabase.co/rest/v1/avisos?id=eq.a1');
    expect(pedidas[0].opciones.method).toBe('PATCH');
    expect(JSON.parse(pedidas[0].opciones.body)).toEqual({ estado: 'revisado' });
  });

  it('si Supabase falla, avisa con un error', async () => {
    const { obtener } = obtenerFalso([], false);
    await expect(verAvisosFallidos(crearAvisosSupabase('t', obtener, CONEXION))).rejects.toThrow('500');
  });
});

describe('listaAvisosFallidos', () => {
  it('un aviso por producto, con su boton Entendido', () => {
    const html = listaAvisosFallidos([{ id: 'a1', producto: 'Dell Latitude 7420' }]);
    expect(html).toContain('No pudimos avisarte por correo que se agotó <strong>Dell Latitude 7420</strong>.');
    expect(html).toContain('data-revisar="a1"');
  });

  it('sin avisos no pinta nada', () => {
    expect(listaAvisosFallidos([])).toBe('');
  });

  it('escapa el nombre del producto', () => {
    expect(listaAvisosFallidos([{ id: 'a1', producto: '<img src=x>' }])).not.toContain('<img');
  });
});
