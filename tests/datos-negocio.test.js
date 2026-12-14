import { describe, it, expect } from 'vitest';
import {
  cambiosDatosNegocio,
  erroresDatosNegocio,
  limpiarDatosNegocio
} from '../assets/js/dominio/datos-negocio.js';

const FORMULARIO = {
  razonSocial: ' DAZZAN, S. DE R.L. ',
  nombreComercial: 'Dazzan Technology',
  rtn: '0501-9024-076200',
  direccion: 'Barrio Guadalupe, 19 calle, local A',
  telefono: '+504 3180-7243',
  correo: 'dazzantech@gmail.com',
  instagram: 'https://www.instagram.com/dazzantech/',
  whatsapp: '31807243',
  enlaceMapa: 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7',
  tiktok: '',
  facebook: '',
  proximaFactura: '13',
  proximaCotizacion: '5'
};
const limpios = (cambios = {}) => limpiarDatosNegocio({ ...FORMULARIO, ...cambios });

describe('limpiarDatosNegocio', () => {
  it('quita espacios, deja el RTN solo con digitos y el numero como numero', () => {
    const datos = limpios();
    expect(datos.razonSocial).toBe('DAZZAN, S. DE R.L.');
    expect(datos.rtn).toBe('05019024076200');
    expect(datos.proximaFactura).toBe(13);
  });

  it('los opcionales sin escribir quedan vacios, no undefined', () => {
    const datos = limpiarDatosNegocio({ ...FORMULARIO, correo: undefined, instagram: null, rtn: undefined });
    expect([datos.correo, datos.instagram, datos.rtn]).toEqual(['', '', '']);
  });
});

describe('erroresDatosNegocio', () => {
  it('datos completos y el mismo numero: sin errores', () => {
    expect(erroresDatosNegocio(limpios(), 13)).toEqual([]);
  });

  it('pide razon social, nombre comercial, direccion y telefono', () => {
    const vacios = limpios({ razonSocial: ' ', nombreComercial: '', direccion: '', telefono: '' });
    expect(erroresDatosNegocio(vacios, 13)).toEqual([
      'Escribe la razón social.',
      'Escribe el nombre comercial.',
      'Escribe la dirección.',
      'Escribe el teléfono.'
    ]);
  });

  it('RTN, correo e Instagram pueden quedar vacios', () => {
    expect(erroresDatosNegocio(limpios({ rtn: '', correo: '', instagram: '' }), 13)).toEqual([]);
  });

  it('el RTN debe tener 14 digitos: 13 es una identidad, no un RTN', () => {
    expect(erroresDatosNegocio(limpios({ rtn: '0501-9024-07620' }), 13)).toEqual([
      'El RTN lleva 14 dígitos; tiene 13.'
    ]);
  });

});

describe('erroresDatosNegocio: numero de la proxima factura', () => {
  it('el numero puede subir', () => {
    expect(erroresDatosNegocio(limpios({ proximaFactura: '351' }), 13)).toEqual([]);
  });

  it('el numero no puede bajar, ni por uno', () => {
    expect(erroresDatosNegocio(limpios({ proximaFactura: '12' }), 13)).toEqual([
      'El número de la próxima factura solo puede subir: no puede ser menor que 13.'
    ]);
  });

  it.each(['', 'abc', '0', '-5', '13.5'])('rechaza "%s" como numero de factura', (valor) => {
    expect(erroresDatosNegocio(limpios({ proximaFactura: valor }), 1)).toEqual([
      'El número de la próxima factura debe ser un número entero.'
    ]);
  });
});

describe('cambiosDatosNegocio', () => {
  it('devuelve solo los campos que cambiaron', () => {
    const antes = limpios();
    expect(cambiosDatosNegocio(antes, { ...antes, telefono: '9999-9999' })).toEqual({ telefono: '9999-9999' });
  });

  it('sin cambios devuelve un objeto vacio', () => {
    expect(cambiosDatosNegocio(limpios(), limpios())).toEqual({});
  });

  it('un numero igual no cuenta como cambio, asi no se reescribe', () => {
    const antes = limpios();
    expect(cambiosDatosNegocio(antes, { ...antes })).not.toHaveProperty('proximaFactura');
  });
});

describe('datos del negocio con el contacto de la tienda (RN-41)', () => {
  it('limpia el WhatsApp junto con el resto', () => {
    expect(limpios({ whatsapp: '+504 3180-7243' }).whatsapp).toBe('31807243');
  });

  it('suma los errores del contacto antes del numero de factura', () => {
    expect(erroresDatosNegocio(limpios({ whatsapp: '', proximaFactura: '1' }), 13)).toEqual([
      'El WhatsApp lleva 8 dígitos; tiene 0.',
      'El número de la próxima factura solo puede subir: no puede ser menor que 13.'
    ]);
  });
});
