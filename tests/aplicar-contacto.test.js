import { afterEach, describe, it, expect } from 'vitest';
import { aplicarContacto } from '../assets/js/adaptadores/entrada/aplicar-contacto.js';
import { enlaceConsulta, usarNumeroWhatsApp } from '../assets/js/adaptadores/salida/whatsapp.js';

// Un nodo y una pagina falsos: alcanzan para probar sin navegador.
function nodo(href = '') {
  const atributos = { href };
  return {
    hidden: false,
    textContent: '',
    getAttribute: (nombre) => atributos[nombre],
    setAttribute: (nombre, valor) => {
      atributos[nombre] = valor;
    }
  };
}

function pagina() {
  const nodos = {
    'a[href^="https://wa.me/"]': [nodo('https://wa.me/50431807243'), nodo('https://wa.me/50431807243?text=Hola')],
    '[data-contacto="telefono"]': [nodo()],
    '[data-contacto="direccion"]': [nodo()],
    '[data-contacto="enlaceMapa"]': [nodo('https://maps.app.goo.gl/viejo')],
    '[data-contacto="instagram"]': [nodo('https://www.instagram.com/viejo/')],
    '[data-contacto="tiktok"]': [nodo('https://www.tiktok.com/@viejo')],
    '[data-contacto="facebook"]': [nodo('https://www.facebook.com/viejo')]
  };
  return { nodos, querySelectorAll: (selector) => nodos[selector] ?? [] };
}

const CONTACTO = {
  direccion: 'Colonia Nueva, local B',
  whatsapp: '99998888',
  enlaceMapa: 'https://maps.app.goo.gl/nuevo',
  instagram: null,
  tiktok: '',
  facebook: 'https://www.facebook.com/nuevo'
};

describe('aplicarContacto', () => {
  afterEach(() => usarNumeroWhatsApp('31807243'));

  it('cambia el numero en todos los enlaces de WhatsApp y en el texto', () => {
    const raiz = pagina();
    aplicarContacto(raiz, CONTACTO);
    const [boton, conMensaje] = raiz.nodos['a[href^="https://wa.me/"]'];
    expect([boton.getAttribute('href'), conMensaje.getAttribute('href')]).toEqual([
      'https://wa.me/50499998888',
      'https://wa.me/50499998888?text=Hola'
    ]);
    expect(raiz.nodos['[data-contacto="telefono"]'][0].textContent).toBe('+504 9999-8888');
  });

  it('los enlaces que se pinten despues tambien salen con el numero nuevo', () => {
    aplicarContacto(pagina(), CONTACTO);
    expect(enlaceConsulta({ marca: 'Dell', nombre: 'Latitude', precio: 100 })).toContain('wa.me/50499998888');
  });

});

describe('aplicarContacto: direccion y redes', () => {
  afterEach(() => usarNumeroWhatsApp('31807243'));

  it('pone la direccion y los enlaces validos', () => {
    const raiz = pagina();
    aplicarContacto(raiz, CONTACTO);
    expect(raiz.nodos['[data-contacto="direccion"]'][0].textContent).toBe('Colonia Nueva, local B');
    expect(raiz.nodos['[data-contacto="enlaceMapa"]'][0].getAttribute('href')).toBe('https://maps.app.goo.gl/nuevo');
    expect(raiz.nodos['[data-contacto="facebook"]'][0].getAttribute('href')).toBe('https://www.facebook.com/nuevo');
  });

  it('una red vacia se oculta; una que no llego valida se queda con el respaldo', () => {
    const raiz = pagina();
    aplicarContacto(raiz, CONTACTO);
    expect(raiz.nodos['[data-contacto="tiktok"]'][0].hidden).toBe(true);
    const instagram = raiz.nodos['[data-contacto="instagram"]'][0];
    expect([instagram.hidden, instagram.getAttribute('href')]).toEqual([false, 'https://www.instagram.com/viejo/']);
  });

  it('sin WhatsApp ni direccion validos no toca esos lugares', () => {
    const raiz = pagina();
    aplicarContacto(raiz, { ...CONTACTO, whatsapp: null, direccion: null });
    expect(raiz.nodos['a[href^="https://wa.me/"]'][0].getAttribute('href')).toBe('https://wa.me/50431807243');
    expect(raiz.nodos['[data-contacto="direccion"]'][0].textContent).toBe('');
  });
});
