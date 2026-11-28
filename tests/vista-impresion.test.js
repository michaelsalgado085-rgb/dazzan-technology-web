import { describe, it, expect } from 'vitest';
import { hojaFactura, hojaGarantia } from '../assets/js/adaptadores/entrada/vista-impresion.js';
import { TERMINOS, RECOMENDACIONES, PROCEDIMIENTO } from '../assets/js/adaptadores/entrada/texto-garantia.js';

const NEGOCIO = {
  razonSocial: 'DAZZAN S. de R.L.',
  nombreComercial: 'Dazzan Technology',
  rtn: '05019024076200',
  direccion: 'Barrio Guadalupe, San Pedro Sula',
  telefono: '+504 3180-7243',
  instagram: 'dazzantech',
  cai: '',
  rangoAutorizado: '',
  fechaLimiteEmision: ''
};

function documento(cambios = {}) {
  return {
    numero: '00769',
    fecha: new Date(2026, 10, 25),
    anulada: false,
    negocio: NEGOCIO,
    cliente: { nombre: 'Ana Pérez', identificacion: '0501-1990-01234' },
    lineas: [
      { cantidad: 1, descripcion: 'Latitude 7420', marca: 'Dell', precio: 10500, descuento: 500, numeroSerie: 'SN-1', importe: 10000 },
      { cantidad: 2, descripcion: 'Cobra Pro', marca: 'Redragon', precio: 950, descuento: 0, numeroSerie: '', importe: 1900 }
    ],
    pagos: [{ metodo: 'efectivo', monto: 2000 }, { metodo: 'tarjeta', monto: 9400 }],
    subtotal: 11900,
    descuentoAdicional: 500,
    total: 11400,
    garantia: { meses: 3, vence: new Date(2027, 1, 25) },
    ...cambios
  };
}
const sinEspacios = (texto) => texto.replace(/\s/g, '');

describe('hojaFactura (RF-26)', () => {
  it('lleva negocio, numero, fecha y cliente', () => {
    const html = hojaFactura(documento());
    for (const texto of ['DAZZAN S. de R.L.', 'RTN 05019024076200', '00769', '25/11/2026', 'Ana Pérez', '0501-1990-01234']) {
      expect(html).toContain(texto);
    }
  });

  it('una fila por producto, con cantidad, serie, descuento e importe', () => {
    const html = sinEspacios(hojaFactura(documento()));
    expect(html.match(/<tr>/g)).toHaveLength(3);
    expect(html).toContain('SN-1');
    expect(html).toContain('L500.00');
    expect(html).toContain('L10,000.00');
  });

  it('pagos, totales y la leyenda del ISV (RN-08)', () => {
    const html = sinEspacios(hojaFactura(documento()));
    expect(html).toContain('EfectivoL2,000.00·TarjetaL9,400.00');
    expect(html).toContain('L11,400.00');
    expect(html).toContain('PreciosconISVincluido');
  });

  it('dice el plazo y la fecha exacta de vencimiento (RN-25)', () => {
    expect(hojaFactura(documento())).toContain('Garantía de 3 meses de la tienda.</strong> Válida hasta el 25 de febrero de 2027');
  });
});

describe('hojaFactura: casos especiales', () => {
  it('los datos fiscales vacios salen como raya para llenar (RN-16)', () => {
    expect(hojaFactura(documento()).match(/hoja__blanco/g)).toHaveLength(3);
  });

  it('sin identificacion del cliente tambien queda la raya', () => {
    const html = hojaFactura(documento({ cliente: { nombre: 'Ana', identificacion: '' } }));
    expect(html.match(/hoja__blanco/g)).toHaveLength(4);
  });

  it('total cero dice que no hubo pago (RN-22)', () => {
    expect(hojaFactura(documento({ pagos: [] }))).toContain('Sin pago (total cero).');
  });

  it('una anulada lleva la marca de anulada', () => {
    expect(hojaFactura(documento({ anulada: true }))).toContain('hoja__anulada');
    expect(hojaFactura(documento())).not.toContain('hoja__anulada');
  });

  it('escapa lo que escribio quien facturo', () => {
    const html = hojaFactura(documento({ cliente: { nombre: '<script>x</script>', identificacion: '' } }));
    expect(html).not.toContain('<script>');
  });
});

describe('hojaGarantia (RN-09, RN-15)', () => {
  it('lleva todas las recomendaciones, terminos y pasos', () => {
    const html = hojaGarantia();
    expect(html.match(/<li>/g)).toHaveLength(RECOMENDACIONES.length + TERMINOS.length + PROCEDIMIENTO.length);
    expect(html).toContain('Recomendaciones de uso y cuidado');
    expect(html).toContain('Términos y condiciones de garantía');
    expect(html).toContain('IMPORTANTE:');
  });

  it('el texto del negocio queda completo: 9 recomendaciones, 12 terminos y 4 pasos', () => {
    expect([RECOMENDACIONES.length, TERMINOS.length, PROCEDIMIENTO.length]).toEqual([9, 12, 4]);
  });
});
