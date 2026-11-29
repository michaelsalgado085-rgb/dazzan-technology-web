import { describe, it, expect } from 'vitest';
import { consultaDeHistorial, crearFacturasSupabase } from '../assets/js/adaptadores/salida/facturas-supabase.js';

const CONEXION = { URL: 'https://ejemplo.supabase.co', CLAVE_PUBLICA: 'clave' };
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
const parametros = (consulta) => Object.fromEntries(new URLSearchParams(consulta));

function obtenerFalso(respuesta) {
  const pedidas = [];
  const obtener = async (url, opciones) => {
    pedidas.push({ url, opciones });
    return respuesta;
  };
  return { pedidas, obtener };
}

describe('consultaDeHistorial (RF-28)', () => {
  it('sin buscar trae la primera pagina, de la mas nueva a la mas vieja', () => {
    expect(parametros(consultaDeHistorial({}, 30))).toMatchObject({ order: 'numero.desc', limit: '30', offset: '0' });
  });

  it('solo numeros busca ese numero de factura, con o sin ceros', () => {
    expect(parametros(consultaDeHistorial({ termino: '00769' })).numero).toBe('eq.769');
  });

  it('con letras busca por cliente, sin importar mayusculas', () => {
    expect(parametros(consultaDeHistorial({ termino: ' ana ' })).cliente_nombre).toBe('ilike.*ana*');
  });

  it('quita los caracteres que PostgREST usa como sintaxis', () => {
    expect(parametros(consultaDeHistorial({ termino: 'a*b,(c)' })).cliente_nombre).toBe('ilike.*a b  c *');
  });

  it('la pagina siguiente empieza donde termino la anterior', () => {
    expect(parametros(consultaDeHistorial({ desde: 30 }, 30)).offset).toBe('30');
  });
});

describe('historial en Supabase', () => {
  it('listar trae facturas traducidas', async () => {
    const { pedidas, obtener } = obtenerFalso({ ok: true, json: async () => [FILA] });
    const facturas = await crearFacturasSupabase('token', obtener, CONEXION).listar({ termino: 'ana' });
    expect(facturas[0]).toMatchObject({ numero: 769, total: 10000, cliente: { nombre: 'Ana Pérez' } });
    expect(pedidas[0].url).toContain('/rest/v1/facturas?select=');
    expect(pedidas[0].opciones.headers.Authorization).toBe('Bearer token');
  });

  it('anular llama a anular_factura con el id (RF-29)', async () => {
    const { pedidas, obtener } = obtenerFalso({ ok: true, json: async () => ({ ...FILA, anulada: true }) });
    const factura = await crearFacturasSupabase('t', obtener, CONEXION).anular('f1');
    expect(factura.anulada).toBe(true);
    expect(pedidas[0].url).toBe('https://ejemplo.supabase.co/rest/v1/rpc/anular_factura');
    expect(JSON.parse(pedidas[0].opciones.body)).toEqual({ factura_id: 'f1' });
  });

  it('anular una ya anulada llega con el mensaje de la base', async () => {
    const cuerpo = { code: 'P0002', message: 'La factura no existe o ya estaba anulada' };
    const { obtener } = obtenerFalso({ ok: false, status: 400, json: async () => cuerpo });
    await expect(crearFacturasSupabase('t', obtener, CONEXION).anular('f1')).rejects.toMatchObject({
      codigo: 'regla',
      message: 'La factura no existe o ya estaba anulada'
    });
  });
});
