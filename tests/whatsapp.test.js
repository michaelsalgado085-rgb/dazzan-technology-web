import { afterEach, describe, it, expect } from 'vitest';
import { agregarLinea } from '../assets/js/dominio/cotizacion.js';
import {
  cambiarNumeroDelEnlace,
  construirMensaje,
  enlaceConsulta,
  enlaceWhatsApp,
  telefonoVisible,
  usarNumeroWhatsApp
} from '../assets/js/adaptadores/salida/whatsapp.js';

const LAPTOP = {
  id: 1,
  nombre: 'Vostro 5410',
  precio: 9900,
  stock: 2,
  condicion: 'usado'
};
const TECLADO = {
  id: 2,
  nombre: 'Teclado RK61',
  precio: 1450,
  stock: 5,
  condicion: 'nuevo'
};

describe('construirMensaje', () => {
  it('devuelve cadena vacia sin productos', () => {
    expect(construirMensaje([])).toBe('');
  });

  it('incluye el nombre y la cantidad del producto', () => {
    const mensaje = construirMensaje(agregarLinea([], LAPTOP));
    expect(mensaje).toContain('Vostro 5410 x1');
  });

  it('incluye el total estimado', () => {
    const mensaje = construirMensaje(agregarLinea([], LAPTOP));
    expect(mensaje).toContain('Total estimado');
  });

  it('el total del mensaje no lleva ISV sumado', () => {
    const mensaje = construirMensaje(agregarLinea([], TECLADO, 2));
    expect(mensaje).toContain('Total estimado: L');
    expect(mensaje).toContain('2,900.00');
    expect(mensaje).not.toContain('3,335.00');
  });
});

describe('enlaceWhatsApp', () => {
  it('apunta al numero del negocio', () => {
    expect(enlaceWhatsApp(agregarLinea([], LAPTOP))).toContain(
      'wa.me/50431807243'
    );
  });

  it('codifica el mensaje en la URL', () => {
    expect(enlaceWhatsApp(agregarLinea([], LAPTOP))).toContain('?text=Hola');
  });
});

describe('numero de WhatsApp que llega de la base (ADR-004)', () => {
  afterEach(() => usarNumeroWhatsApp('31807243'));

  it('despues de usarNumeroWhatsApp, los enlaces nuevos salen con ese numero', () => {
    usarNumeroWhatsApp('99998888');
    expect(enlaceWhatsApp(agregarLinea([], LAPTOP))).toMatch(/^https:\/\/wa\.me\/50499998888\?text=/);
    expect(enlaceConsulta({ marca: 'Dell', nombre: 'Latitude', precio: 100 })).toMatch(/^https:\/\/wa\.me\/50499998888\?text=/);
  });

  it('cambiarNumeroDelEnlace cambia el numero y deja el mensaje', () => {
    expect(cambiarNumeroDelEnlace('https://wa.me/50431807243?text=Hola', '99998888')).toBe('https://wa.me/50499998888?text=Hola');
  });

  it('cambiarNumeroDelEnlace no toca un enlace que no es de WhatsApp', () => {
    expect(cambiarNumeroDelEnlace('https://www.instagram.com/dazzantech/', '99998888')).toBe('https://www.instagram.com/dazzantech/');
  });

  it('telefonoVisible lo escribe como se lee en la pagina', () => {
    expect(telefonoVisible('31807243')).toBe('+504 3180-7243');
  });
});
