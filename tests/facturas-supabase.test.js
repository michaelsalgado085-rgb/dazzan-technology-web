import { describe, it, expect } from 'vitest';
import { crearFacturasSupabase } from '../assets/js/adaptadores/salida/facturas-supabase.js';
import {
  facturaADatos,
  filaAFactura,
  filaAFacturaCompleta
} from '../assets/js/adaptadores/salida/traductor-facturas-supabase.js';

const CONEXION = { URL: 'https://ejemplo.supabase.co', CLAVE_PUBLICA: 'clave' };
const FACTURA = {
  cliente: { nombre: '  Ana Pérez ', identificacion: ' 0501-1990-01234 ' },
  lineas: [
    { productoId: 'p1', descripcion: 'Latitude 7420', precio: 10500, cantidad: 1, descuento: 500, numeroSerie: ' SN1 ', existencias: 2 }
  ],
  descuentoAdicional: 0,
  pagos: [{ metodo: 'efectivo', monto: 10000 }],
  subtotal: 10000,
  total: 10000
};
const FILA = {
  id: 'f1',
  numero: 769,
  emitida_en: '2026-11-25T15:00:00Z',
  cliente_nombre: 'Ana Pérez',
  cliente_identificacion: null,
  subtotal: '10000.00',
  descuento_adicional: '0.00',
  total: '10000.00',
  anulada: false
};

function obtenerFalso(respuesta) {
  const pedidas = [];
  const obtener = async (url, opciones) => {
    pedidas.push({ url, opciones });
    return respuesta;
  };
  return { pedidas, obtener };
}

describe('facturaADatos: del dominio a emitir_factura', () => {
  it('traduce los nombres y limpia los espacios', () => {
    expect(facturaADatos(FACTURA)).toEqual({
      cliente_nombre: 'Ana Pérez',
      cliente_identificacion: '0501-1990-01234',
      descuento_adicional: 0,
      lineas: [{ producto_id: 'p1', cantidad: 1, descuento: 500, numero_serie: 'SN1' }],
      pagos: [{ metodo: 'efectivo', monto: 10000 }]
    });
  });

  it('no manda precios ni totales: la base usa los suyos', () => {
    const datos = JSON.stringify(facturaADatos(FACTURA));
    expect(datos).not.toContain('10500');
    expect(datos).not.toContain('total');
  });

  it('lo opcional que falta viaja vacio', () => {
    const datos = facturaADatos({ cliente: { nombre: 'Ana' }, lineas: [{ productoId: 'p1', cantidad: 1 }] });
    expect(datos).toMatchObject({ cliente_identificacion: '', descuento_adicional: 0, pagos: [] });
    expect(datos.lineas[0]).toEqual({ producto_id: 'p1', cantidad: 1, descuento: 0, numero_serie: '' });
  });
});

describe('filaAFactura: de la base al dominio', () => {
  it('convierte los montos a numero y la identificacion vacia a texto', () => {
    expect(filaAFactura(FILA)).toEqual({
      id: 'f1',
      numero: 769,
      emitidaEn: '2026-11-25T15:00:00Z',
      cliente: { nombre: 'Ana Pérez', identificacion: '' },
      subtotal: 10000,
      descuentoAdicional: 0,
      total: 10000,
      anulada: false
    });
  });
});

describe('repositorio de facturas en Supabase', () => {
  it('llama a emitir_factura con el token y devuelve la factura con su numero', async () => {
    const { pedidas, obtener } = obtenerFalso({ ok: true, json: async () => FILA });
    const factura = await crearFacturasSupabase('token', obtener, CONEXION).emitir(FACTURA);
    expect(factura.numero).toBe(769);
    expect(pedidas[0].url).toBe('https://ejemplo.supabase.co/rest/v1/rpc/emitir_factura');
    expect(pedidas[0].opciones.headers.Authorization).toBe('Bearer token');
    expect(JSON.parse(pedidas[0].opciones.body).datos.cliente_nombre).toBe('Ana Pérez');
  });
});

describe('facturaADatos: clave de idempotencia (RN-43)', () => {
  it('la clave de la factura viaja como clave_idempotencia (RN-43)', () => {
    expect(facturaADatos({ ...FACTURA, clave: 'c-1' }).clave_idempotencia).toBe('c-1');
  });

  it('sin clave no manda el campo', () => {
    expect(facturaADatos(FACTURA)).not.toHaveProperty('clave_idempotencia');
  });
});

describe('repositorio de facturas en Supabase: errores', () => {
  const emitirCon = (status, cuerpo) => {
    const json = async () => cuerpo;
    return crearFacturasSupabase('t', obtenerFalso({ ok: false, status, json }).obtener, CONEXION).emitir(FACTURA);
  };

  it('una regla de la base llega con su mensaje', async () => {
    await expect(emitirCon(400, { code: '23514', message: 'No hay existencias suficientes de Latitude 7420' }))
      .rejects.toMatchObject({ codigo: 'regla', message: 'No hay existencias suficientes de Latitude 7420' });
  });

  it('sin permiso es un error de sesion', async () => {
    await expect(emitirCon(403, { code: '42501' })).rejects.toMatchObject({ codigo: 'sesion' });
    await expect(emitirCon(401, {})).rejects.toMatchObject({ codigo: 'sesion' });
  });

  it('cualquier otra falla es de red, aunque la respuesta no sea JSON', async () => {
    const obtener = obtenerFalso({ ok: false, status: 502, json: async () => JSON.parse('<html>') }).obtener;
    await expect(crearFacturasSupabase('t', obtener, CONEXION).emitir(FACTURA)).rejects.toMatchObject({ codigo: 'red' });
  });
});

const FILA_COMPLETA = {
  ...FILA,
  factura_lineas: [
    {
      cantidad: 1,
      descripcion: 'Latitude 7420',
      marca: 'Dell',
      detalle: 'Intel Core i7 · 16 GB',
      precio_unitario: '10500.00',
      descuento: '500.00',
      numero_serie: null,
      importe: '10000.00'
    }
  ],
  factura_pagos: [{ metodo: 'efectivo', monto: '10000.00' }]
};

describe('filaAFacturaCompleta: la factura guardada con lineas y pagos', () => {
  it('convierte montos y deja la serie vacia como texto', () => {
    const factura = filaAFacturaCompleta(FILA_COMPLETA);
    expect(factura.lineas).toEqual([
      {
        cantidad: 1,
        descripcion: 'Latitude 7420',
        marca: 'Dell',
        detalle: 'Intel Core i7 · 16 GB',
        precio: 10500,
        descuento: 500,
        numeroSerie: '',
        importe: 10000
      }
    ]);
    expect(factura.pagos).toEqual([{ metodo: 'efectivo', monto: 10000 }]);
    expect(factura.numero).toBe(769);
  });

  it('una linea de antes de la migracion 007 queda sin detalle', () => {
    const vieja = { ...FILA, factura_lineas: [{ ...FILA_COMPLETA.factura_lineas[0], detalle: undefined }] };
    expect(filaAFacturaCompleta(vieja).lineas[0].detalle).toBe('');
  });

  it('sin lineas ni pagos embebidos quedan listas vacias', () => {
    expect(filaAFacturaCompleta(FILA)).toMatchObject({ lineas: [], pagos: [] });
  });

});

describe('filaAFacturaCompleta: datos del emisor guardados (RN-42)', () => {
  it('trae la copia del emisor con los nombres del dominio (migracion 010)', () => {
    const emisor = { razon_social: 'DAZZAN, S. DE R.L.', nombre_comercial: 'Dazzan', rtn: '05019024076200', direccion: 'Local A', telefono: '1', instagram: null, correo: 'a@b.c' };
    const factura = filaAFacturaCompleta({ ...FILA_COMPLETA, emisor });
    expect(factura.emisor).toMatchObject({ razonSocial: 'DAZZAN, S. DE R.L.', rtn: '05019024076200', direccion: 'Local A', instagram: '', correo: 'a@b.c' });
  });

  it('una factura de antes de la 010 queda sin emisor', () => {
    expect(filaAFacturaCompleta(FILA_COMPLETA).emisor).toBeNull();
  });
});

describe('repositorio de facturas en Supabase: obtener', () => {
  it('pide la factura con sus lineas y pagos', async () => {
    const { pedidas, obtener } = obtenerFalso({ ok: true, json: async () => [FILA_COMPLETA] });
    const factura = await crearFacturasSupabase('token', obtener, CONEXION).obtener('f1');
    expect(factura.lineas).toHaveLength(1);
    expect(pedidas[0].url).toContain('/rest/v1/facturas?id=eq.f1&select=*,factura_lineas(*),factura_pagos(*)');
    expect(pedidas[0].opciones.headers.Authorization).toBe('Bearer token');
  });

  it('una factura que no existe es un error claro', async () => {
    const { obtener } = obtenerFalso({ ok: true, json: async () => [] });
    await expect(crearFacturasSupabase('t', obtener, CONEXION).obtener('f9')).rejects.toMatchObject({ codigo: 'no-existe' });
  });

  it('sin permiso para leer es error de sesion', async () => {
    const { obtener } = obtenerFalso({ ok: false, status: 401, json: async () => ({}) });
    await expect(crearFacturasSupabase('t', obtener, CONEXION).obtener('f1')).rejects.toMatchObject({ codigo: 'sesion' });
  });
});

describe('repositorio de facturas en Supabase: factura repetida (RN-43)', () => {
  const emitirCon = (status, cuerpo) => {
    const json = async () => cuerpo;
    return crearFacturasSupabase('t', obtenerFalso({ ok: false, status, json }).obtener, CONEXION).emitir(FACTURA);
  };

  it('la misma clave con otros datos (409) dice que factura ya existe', async () => {
    await expect(emitirCon(409, { code: '23505', details: '12' })).rejects.toMatchObject({
      codigo: 'duplicada',
      message: 'Esta factura ya se emitió como la #00012 con otros datos. Revísala en Facturas emitidas; si es otra venta, recarga la página para empezar una nueva.'
    });
  });

  it('un 409 sin numero igual avisa, sin inventar el numero', async () => {
    const error = await emitirCon(409, { code: '23505' }).catch((fallo) => fallo);
    expect(error.codigo).toBe('duplicada');
    expect(error.message).toMatch(/^Esta factura ya se emitió con otros datos\./);
  });
});
