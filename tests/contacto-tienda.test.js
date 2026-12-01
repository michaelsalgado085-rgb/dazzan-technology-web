import { describe, it, expect } from 'vitest';
import { cargarContactoTienda } from '../assets/js/casos-de-uso/contacto-tienda.js';

describe('cargarContactoTienda', () => {
  it('devuelve el contacto ya revisado con las reglas', async () => {
    const repositorio = { leer: async () => ({ whatsapp: '3180-7243', enlaceMapa: 'javascript:x', tiktok: '' }) };
    const contacto = await cargarContactoTienda(repositorio);
    expect([contacto.whatsapp, contacto.enlaceMapa, contacto.tiktok]).toEqual(['31807243', null, '']);
  });

  it('si la base no responde devuelve null y la tienda usa su respaldo', async () => {
    const repositorio = { leer: async () => Promise.reject(new Error('sin red')) };
    expect(await cargarContactoTienda(repositorio)).toBeNull();
  });
});
