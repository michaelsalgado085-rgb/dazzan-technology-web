import { describe, it, expect } from 'vitest';
import {
  formatearTelefono,
  textoAyudaProxima,
  textoConfirmarNegocio,
  valoresDelFormulario
} from '../assets/js/adaptadores/entrada/vista-negocio.js';

describe('textoConfirmarNegocio', () => {
  it('un solo cambio', () => {
    expect(textoConfirmarNegocio({ telefono: '9999-9999' })).toBe(
      'Vas a cambiar: teléfono. Sale así en todas las facturas que siguen. ¿Guardar?'
    );
  });

  it('varios cambios, separados con comas y "y"', () => {
    expect(textoConfirmarNegocio({ rtn: '1', correo: 'a@b.c', proximaFactura: 351 })).toBe(
      'Vas a cambiar: RTN, correo y número de la próxima factura. Sale así en todas las facturas que siguen. ¿Guardar?'
    );
  });
});

describe('textoAyudaProxima', () => {
  it('muestra el numero como se imprime, con ceros a la izquierda', () => {
    expect(textoAyudaProxima(13)).toBe('La próxima factura sale con el número 00013. Solo se puede subir, nunca bajar.');
  });
});

describe('valoresDelFormulario', () => {
  it('el RTN va con guiones y el numero como texto', () => {
    const valores = valoresDelFormulario({ razonSocial: 'DAZZAN', rtn: '05019024076200', whatsapp: '31807243', proximaFactura: 13 });
    expect(valores).toEqual({ razonSocial: 'DAZZAN', rtn: '0501-9024-076200', whatsapp: '3180-7243', proximaFactura: '13' });
  });

  it('sin RTN queda vacio', () => {
    expect(valoresDelFormulario({ rtn: '', whatsapp: '', proximaFactura: 1 }).rtn).toBe('');
  });
});

describe('formatearTelefono', () => {
  it('8 digitos van con guion en medio', () => {
    expect(formatearTelefono('31807243')).toBe('3180-7243');
  });

  it('lo que no tiene 8 digitos se deja como esta', () => {
    expect(formatearTelefono('')).toBe('');
    expect(formatearTelefono('123')).toBe('123');
  });
});

describe('textoConfirmarNegocio: contacto de la tienda', () => {
  it('nombra el WhatsApp y el link del mapa', () => {
    expect(textoConfirmarNegocio({ whatsapp: '1', enlaceMapa: 'x' })).toBe(
      'Vas a cambiar: WhatsApp y link de "Cómo llegar". Sale así en la tienda. ¿Guardar?'
    );
  });

  it('la direccion se nota en las facturas y en la tienda', () => {
    expect(textoConfirmarNegocio({ direccion: 'x' })).toBe(
      'Vas a cambiar: dirección. Sale así en todas las facturas que siguen y en la tienda. ¿Guardar?'
    );
  });
});
