import { describe, it, expect } from 'vitest';
import { erroresDatosNegocio, limpiarDatosNegocio } from '../assets/js/dominio/datos-negocio.js';
import { cambiosAFila, filaAEdicion } from '../assets/js/adaptadores/salida/configuracion-supabase.js';

const FORMULARIO = {
  razonSocial: 'DAZZAN, S. DE R.L.', nombreComercial: 'Dazzan Technology', rtn: '', direccion: 'Barrio Guadalupe',
  telefono: '31807243', correo: '', instagram: '', whatsapp: '31807243', enlaceMapa: 'https://maps.app.goo.gl/gRzq7hwMTLadv3uM7', tiktok: '', facebook: '',
  proximaFactura: '13', proximaCotizacion: '5'
};
const errores = (cambios) => erroresDatosNegocio(limpiarDatosNegocio({ ...FORMULARIO, ...cambios }), 13);
const ERROR = 'El número de la próxima cotización debe ser un número entero de 1 o más.';

describe('proxima cotizacion en datos del negocio (RN-54)', () => {
  it('se limpia como numero', () => {
    expect(limpiarDatosNegocio(FORMULARIO).proximaCotizacion).toBe(5);
  });

  it('puede subir o bajar mientras sea 1 o mas: Julio decide desde donde siguen', () => {
    expect(errores({ proximaCotizacion: '100' })).toEqual([]);
    expect(errores({ proximaCotizacion: '1' })).toEqual([]);
  });

  it('rechaza vacio, cero, negativos y decimales', () => {
    for (const malo of ['', '0', '-3', '2.5', 'abc']) {
      expect(errores({ proximaCotizacion: malo })).toEqual([ERROR]);
    }
  });
});

describe('la proxima cotizacion en la base', () => {
  it('se lee para editar y se guarda en su columna', () => {
    expect(filaAEdicion({ proxima_factura: 13, proxima_cotizacion: 5 }).proximaCotizacion).toBe(5);
    expect(cambiosAFila({ proximaCotizacion: 20 })).toEqual({ proxima_cotizacion: 20 });
  });
});
