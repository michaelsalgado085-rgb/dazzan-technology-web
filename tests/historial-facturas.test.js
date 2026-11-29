import { describe, it, expect } from 'vitest';
import { anularFactura, verFacturas } from '../assets/js/casos-de-uso/historial-facturas.js';

function repositorioFalso() {
  const llamadas = { listar: [], anular: [] };
  return {
    llamadas,
    listar: async (filtro) => (llamadas.listar.push(filtro), [{ id: 'f1', numero: 769 }]),
    anular: async (id) => (llamadas.anular.push(id), { id, numero: 769, anulada: true })
  };
}

describe('verFacturas (RF-28)', () => {
  it('pide al repositorio con el filtro recibido', async () => {
    const repositorio = repositorioFalso();
    expect(await verFacturas(repositorio, { termino: 'ana', desde: 30 })).toHaveLength(1);
    expect(repositorio.llamadas.listar).toEqual([{ termino: 'ana', desde: 30 }]);
  });

  it('sin filtro pide la primera pagina', async () => {
    const repositorio = repositorioFalso();
    await verFacturas(repositorio);
    expect(repositorio.llamadas.listar).toEqual([{}]);
  });
});

describe('anularFactura (RF-29)', () => {
  it('anula y devuelve la factura como quedo', async () => {
    const repositorio = repositorioFalso();
    const resultado = await anularFactura({ id: 'f1', anulada: false }, repositorio);
    expect(resultado).toMatchObject({ anulada: true, factura: { anulada: true, numero: 769 } });
    expect(repositorio.llamadas.anular).toEqual(['f1']);
  });

  it('una ya anulada no se vuelve a anular', async () => {
    const repositorio = repositorioFalso();
    const resultado = await anularFactura({ id: 'f1', anulada: true }, repositorio);
    expect(resultado).toEqual({ anulada: false, motivo: 'Esta factura ya estaba anulada.' });
    expect(repositorio.llamadas.anular).toEqual([]);
  });

  it('si la base falla, el error llega a la pantalla', async () => {
    const repositorio = { anular: async () => Promise.reject(new Error('sin red')) };
    await expect(anularFactura({ id: 'f1', anulada: false }, repositorio)).rejects.toThrow('sin red');
  });
});
