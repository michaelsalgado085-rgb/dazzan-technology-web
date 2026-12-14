import { describe, it, expect } from 'vitest';
import {
  textoAyudaProxima,
  textoConfirmarNegocio,
  valoresDelFormulario
} from '../assets/js/adaptadores/entrada/vista-negocio.js';

describe('textoConfirmarNegocio', () => {
  it('un solo cambio', () => {
    expect(textoConfirmarNegocio({ telefono: '9999-9999' })).toBe(
      'Vas a cambiar: teléfono. Sale así en las facturas y cotizaciones que siguen. ¿Guardar?'
    );
  });

  it('varios cambios, separados con comas y "y"', () => {
    expect(textoConfirmarNegocio({ rtn: '1', correo: 'a@b.c', proximaFactura: 351 })).toBe(
      'Vas a cambiar: RTN, correo y número de la próxima factura. Sale así en las facturas y cotizaciones que siguen. ¿Guardar?'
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
    const valores = valoresDelFormulario({ razonSocial: 'DAZZAN', rtn: '05019024076200', whatsapp: '31807243', proximaFactura: 13, proximaCotizacion: 5 });
    expect(valores).toEqual({ razonSocial: 'DAZZAN', rtn: '0501-9024-076200', whatsapp: '3180-7243', proximaFactura: '13', proximaCotizacion: '5' });
  });

  it('sin RTN queda vacio', () => {
    expect(valoresDelFormulario({ rtn: '', whatsapp: '', proximaFactura: 1 }).rtn).toBe('');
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
      'Vas a cambiar: dirección. Sale así en las facturas y cotizaciones que siguen y en la tienda. ¿Guardar?'
    );
  });
});

describe('textoConfirmarNegocio: el Instagram', () => {
  it('con correo puesto, el Instagram solo se nota en la tienda', () => {
    expect(textoConfirmarNegocio({ instagram: 'x' }, true)).toBe(
      'Vas a cambiar: Instagram. Sale así en la tienda. ¿Guardar?'
    );
  });

  it('sin correo, el Instagram va al pie de la factura en su lugar', () => {
    expect(textoConfirmarNegocio({ instagram: 'x' }, false)).toBe(
      'Vas a cambiar: Instagram. Sale así en todas las facturas que siguen y en la tienda. ¿Guardar?'
    );
  });

  it('el correo siempre se nota en la factura', () => {
    expect(textoConfirmarNegocio({ correo: '' }, false)).toBe(
      'Vas a cambiar: correo. Sale así en las facturas y cotizaciones que siguen. ¿Guardar?'
    );
  });
});
