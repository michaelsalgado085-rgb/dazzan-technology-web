import { describe, it, expect } from 'vitest';
import {
  guardarDatosNegocio,
  leerDatosNegocio,
  revisarDatosNegocio
} from '../assets/js/casos-de-uso/datos-negocio.js';

const ACTUALES = {
  razonSocial: 'DAZZAN, S. DE R.L.',
  nombreComercial: 'Dazzan Technology',
  rtn: '05019024076200',
  direccion: 'Barrio Guadalupe, 19 calle, local A',
  telefono: '+504 3180-7243',
  correo: 'dazzantech@gmail.com',
  instagram: 'https://www.instagram.com/dazzantech/',
  whatsapp: '31807243',
  enlaceMapa: 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7',
  tiktok: '',
  facebook: '',
  proximaFactura: 13,
  proximaCotizacion: 5
};
// El formulario entrega todo como texto.
const formulario = (cambios = {}) => ({ ...ACTUALES, proximaFactura: '13', proximaCotizacion: '5', ...cambios });

function repositorioFalso() {
  const guardados = [];
  return {
    guardados,
    leerParaEditar: async () => ACTUALES,
    actualizar: async (cambios) => (guardados.push(cambios), { ...ACTUALES, ...cambios })
  };
}

describe('revisarDatosNegocio', () => {
  it('devuelve solo lo que cambio, ya limpio', () => {
    const revision = revisarDatosNegocio(ACTUALES, formulario({ telefono: ' 9999-9999 ', proximaFactura: '351' }));
    expect(revision).toEqual({ errores: [], cambios: { telefono: '9999-9999', proximaFactura: 351 } });
  });

  it('el RTN escrito con guiones es el mismo: no cuenta como cambio', () => {
    const revision = revisarDatosNegocio(ACTUALES, formulario({ rtn: '0501-9024-076200', correo: 'otro@gmail.com' }));
    expect(revision.cambios).toEqual({ correo: 'otro@gmail.com' });
  });

  it('sin cambios avisa en vez de preguntar si guardar', () => {
    expect(revisarDatosNegocio(ACTUALES, formulario())).toEqual({ errores: ['No cambiaste ningún dato.'], cambios: {} });
  });

  it('con errores no devuelve cambios', () => {
    const revision = revisarDatosNegocio(ACTUALES, formulario({ proximaFactura: '5', telefono: 'x' }));
    expect(revision.cambios).toEqual({});
    expect(revision.errores).toHaveLength(1);
  });
});

describe('leer y guardar los datos del negocio', () => {
  it('lee por el puerto', async () => {
    expect(await leerDatosNegocio(repositorioFalso())).toEqual(ACTUALES);
  });

  it('guarda solo los cambios y devuelve los datos nuevos', async () => {
    const repositorio = repositorioFalso();
    const negocio = await guardarDatosNegocio(repositorio, { telefono: '9999-9999' });
    expect(repositorio.guardados).toEqual([{ telefono: '9999-9999' }]);
    expect(negocio.telefono).toBe('9999-9999');
  });

  it('si la base rechaza, el error sube a la pantalla', async () => {
    const repositorio = { actualizar: async () => Promise.reject(Object.assign(new Error('usado'), { codigo: 'regla' })) };
    await expect(guardarDatosNegocio(repositorio, { proximaFactura: 14 })).rejects.toMatchObject({ codigo: 'regla' });
  });
});
