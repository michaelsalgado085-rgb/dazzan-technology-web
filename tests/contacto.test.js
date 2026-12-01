import { describe, it, expect } from 'vitest';
import {
  contactoUtilizable,
  enlaceValido,
  erroresContacto,
  limpiarContacto,
  limpiarWhatsapp
} from '../assets/js/dominio/contacto.js';

const CONTACTO = {
  whatsapp: '3180-7243',
  enlaceMapa: 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7',
  instagram: 'https://www.instagram.com/dazzantech/',
  tiktok: 'https://www.tiktok.com/@dazzan.technology',
  facebook: 'https://www.facebook.com/p/Dazzan-Tech-100092587683826/'
};
const limpios = (cambios = {}) => limpiarContacto({ ...CONTACTO, ...cambios });

describe('limpiarWhatsapp', () => {
  it.each(['3180-7243', '3180 7243', '+504 3180-7243', '50431807243'])('"%s" queda en 31807243', (valor) => {
    expect(limpiarWhatsapp(valor)).toBe('31807243');
  });

  it('no recorta un numero que no trae el codigo del pais', () => {
    expect(limpiarWhatsapp('12345678901')).toBe('12345678901');
  });
});

describe('erroresContacto', () => {
  it('contacto completo: sin errores', () => {
    expect(erroresContacto(limpios())).toEqual([]);
  });

  it('Instagram, TikTok y Facebook pueden quedar vacios', () => {
    expect(erroresContacto(limpios({ instagram: '', tiktok: ' ', facebook: '' }))).toEqual([]);
  });

  it('el WhatsApp y "Como llegar" son obligatorios', () => {
    expect(erroresContacto(limpios({ whatsapp: '', enlaceMapa: '' }))).toEqual([
      'El WhatsApp lleva 8 dígitos; tiene 0.',
      'Pega el link de "Cómo llegar".'
    ]);
  });

  it('el WhatsApp no puede tener 7 digitos', () => {
    expect(erroresContacto(limpios({ whatsapp: '3180-724' }))).toEqual(['El WhatsApp lleva 8 dígitos; tiene 7.']);
  });

});

describe('erroresContacto: enlaces de las redes', () => {
  it('pide el link, no el usuario', () => {
    expect(erroresContacto(limpios({ instagram: 'dazzantech', tiktok: '@dazzan.technology' }))).toEqual([
      'El link de Instagram debe empezar con https://www.instagram.com/',
      'El link de TikTok debe empezar con https://www.tiktok.com/@'
    ]);
  });

  it('no acepta el link de otra red en el lugar equivocado', () => {
    expect(erroresContacto(limpios({ facebook: CONTACTO.instagram }))).toEqual([
      'El link de Facebook debe empezar con https://www.facebook.com/'
    ]);
  });
});

describe('enlaceValido', () => {
  it.each([
    ['enlaceMapa', 'https://www.google.com/maps/place/Dazzan'],
    ['tiktok', 'https://vm.tiktok.com/ZM123/'],
    ['facebook', 'https://m.facebook.com/dazzan']
  ])('%s acepta %s', (campo, enlace) => {
    expect(enlaceValido(campo, enlace)).toBe(true);
  });

  it.each([
    ['facebook', 'javascript:alert(1)'],
    ['facebook', 'http://www.facebook.com/dazzan'],
    ['instagram', 'https://www.instagram.com/dazzan tech']
  ])('%s rechaza %s', (campo, enlace) => {
    expect(enlaceValido(campo, enlace)).toBe(false);
  });
});

describe('contactoUtilizable', () => {
  it('deja pasar lo valido, con el WhatsApp limpio', () => {
    expect(contactoUtilizable({ ...CONTACTO, direccion: ' Barrio Guadalupe ' })).toEqual({
      ...CONTACTO,
      whatsapp: '31807243',
      direccion: 'Barrio Guadalupe'
    });
  });

  it('lo invalido queda en null para usar el respaldo', () => {
    const utilizable = contactoUtilizable({ whatsapp: '123', enlaceMapa: 'javascript:x', instagram: 'dazzantech' });
    expect([utilizable.whatsapp, utilizable.enlaceMapa, utilizable.instagram]).toEqual([null, null, null]);
  });

  it('una red vacia queda en "" para ocultar su boton; el mapa vacio usa el respaldo', () => {
    const utilizable = contactoUtilizable({ ...CONTACTO, enlaceMapa: '', tiktok: null, facebook: ' ' });
    expect([utilizable.enlaceMapa, utilizable.tiktok, utilizable.facebook, utilizable.direccion]).toEqual([null, '', '', null]);
  });
});
