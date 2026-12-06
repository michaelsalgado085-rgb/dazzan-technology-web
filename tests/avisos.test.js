import { describe, it, expect } from 'vitest';
import { correoDeAgotado, resultadoDelFallo } from '../assets/js/dominio/avisos.js';

const AHORA = new Date('2026-12-05T20:00:00Z');
const minutosDespues = (minutos) => new Date(AHORA.getTime() + minutos * 60 * 1000);

describe('resultadoDelFallo (RN-45)', () => {
  it.each([
    [0, 5],
    [1, 30],
    [2, 120],
    [3, 360],
    [4, 1440]
  ])('despues de %i fallos anteriores espera %i minutos', (anteriores, minutos) => {
    expect(resultadoDelFallo(anteriores, AHORA)).toEqual({
      estado: 'pendiente',
      intentos: anteriores + 1,
      proximoIntento: minutosDespues(minutos)
    });
  });

  it('el sexto fallo ya no se reintenta: queda fallido', () => {
    expect(resultadoDelFallo(5, AHORA)).toEqual({ estado: 'fallido', intentos: 6 });
  });

  it('sin esperas configuradas, el primer fallo ya es definitivo', () => {
    expect(resultadoDelFallo(0, AHORA, [])).toEqual({ estado: 'fallido', intentos: 1 });
  });
});

describe('correoDeAgotado', () => {
  const AVISO = { producto: 'Dell Latitude 7420', categoria: 'Laptops', facturaNumero: 12 };

  it('dice que se agoto, por cual factura y enlaza al inventario', () => {
    const correo = correoDeAgotado(AVISO, 'https://ejemplo/admin');
    expect(correo.asunto).toBe('Se agotó: Dell Latitude 7420');
    expect(correo.texto).toBe(
      'Se agotó Dell Latitude 7420 (Laptops), con la factura #12.\nRepónlo o revisa su ficha en el inventario.\nhttps://ejemplo/admin'
    );
    expect(correo.html).toContain('<a href="https://ejemplo/admin">Abrir el inventario</a>');
  });

  it('si se agoto editando, no menciona factura', () => {
    expect(correoDeAgotado({ ...AVISO, facturaNumero: null }).texto).toMatch(/^Se agotó Dell Latitude 7420 \(Laptops\)\./);
  });

  it('escapa el nombre del producto en el HTML', () => {
    const correo = correoDeAgotado({ ...AVISO, producto: '<script>x</script>' });
    expect(correo.html).not.toContain('<script>');
    expect(correo.html).toContain('&lt;script&gt;');
  });
});
