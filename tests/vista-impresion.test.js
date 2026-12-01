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
  correo: ''
};

function documento(cambios = {}) {
  return {
    numero: '00769',
    fecha: new Date(2026, 10, 25),
    anulada: false,
    negocio: NEGOCIO,
    cliente: { nombre: 'Ana Pérez', identificacion: '0501-1990-01234' },
    lineas: [
      {
        cantidad: 1,
        descripcion: 'Latitude 7420',
        marca: 'Dell',
        detalle: 'Intel Core i7 · 16 GB',
        precio: 10500,
        descuento: 500,
        numeroSerie: 'SN-1',
        importe: 10000
      },
      { cantidad: 2, descripcion: 'Cobra Pro', marca: 'Redragon', detalle: '', precio: 950, descuento: 0, numeroSerie: '', importe: 1900 }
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

describe('hojaFactura (RF-26): como la plantilla del negocio', () => {
  it('encabezado con lema, direccion, numero y fecha', () => {
    const html = hojaFactura(documento());
    for (const texto of ['Laptops - Tecnología - Servicio', 'Barrio Guadalupe', 'INVOICE # 00769', 'FECHA 25/11/2026']) {
      expect(html).toContain(texto);
    }
  });

  it('datos del cliente con su RTN o identidad', () => {
    const html = hojaFactura(documento());
    expect(html).toContain('CLIENTE: Ana Pérez');
    expect(html).toContain('RTN/ID: 0501-1990-01234');
  });

  it('descripcion con el detalle y marca/modelo juntos', () => {
    const html = hojaFactura(documento());
    expect(html).toContain('<td>Intel Core i7 · 16 GB</td>');
    expect(html).toContain('<td>Dell Latitude 7420</td>');
  });

  it('una linea sin detalle (factura anterior) muestra el nombre; sin serie, una raya', () => {
    const html = hojaFactura(documento());
    expect(html).toContain('<td>Cobra Pro</td>');
    expect(html).toContain('<td>-</td>');
  });

});

describe('hojaFactura: totales', () => {
  it('sin descuento sobre el total no imprime esa linea (RN-13)', () => {
    expect(hojaFactura(documento({ descuentoAdicional: 0 }))).not.toContain('DESCUENTO ADICIONAL');
  });

  it('una factura vieja con descuento sobre el total lo sigue mostrando', () => {
    expect(sinEspacios(hojaFactura(documento()))).toContain('DESCUENTOADICIONAL:</dt><dd>L500.00');
  });

  it('totales y la leyenda del ISV (RN-08)', () => {
    const html = sinEspacios(hojaFactura(documento()));
    expect(html).toContain('SUBTOTAL:</dt><dd>L11,900.00');
    expect(html).toContain('TOTAL:</dt><dd>L11,400.00');
    expect(html).toContain('PreciosconISVincluido');
  });
});

describe('hojaFactura: pago, garantia y datos fiscales', () => {
  it('marca los metodos usados y, con varios, anota el monto de cada uno', () => {
    const html = sinEspacios(hojaFactura(documento()));
    expect(html.match(/hoja__casilla--marcada/g)).toHaveLength(2);
    expect(html).toContain('Efectivo<spanclass="hoja__monto">L2,000.00');
  });

  it('con un solo metodo no repite el monto', () => {
    const html = hojaFactura(documento({ pagos: [{ metodo: 'efectivo', monto: 11400 }] }));
    expect(html).not.toContain('hoja__monto');
    expect(html.match(/hoja__casilla--marcada/g)).toHaveLength(1);
  });

  it('total cero: ninguna casilla marcada (RN-22)', () => {
    expect(hojaFactura(documento({ pagos: [] }))).not.toContain('hoja__casilla--marcada');
  });

  it('dice el plazo y la fecha exacta de vencimiento (RN-25)', () => {
    const html = hojaFactura(documento());
    expect(html).toContain('Garantía de 3 meses de la tienda, válida hasta el 25 de febrero de 2027');
    expect(html).toContain('Conserve este invoice como comprobante de compra.');
  });

});

describe('hojaFactura: datos del emisor', () => {
  it('datos del emisor con razon social y RTN, y sin datos fiscales (RN-16)', () => {
    const html = hojaFactura(documento());
    expect(html).toContain('Datos del emisor');
    expect(html).toContain('<p>DAZZAN S. de R.L.</p>');
    expect(html).toContain('<p>RTN/ID: 05019024076200</p>');
    expect(html).not.toContain('Datos fiscales');
    expect(html).not.toContain('CAI');
  });

  it('sin RTN del negocio no imprime una linea vacia', () => {
    const html = hojaFactura(documento({ negocio: { ...NEGOCIO, rtn: '' } }));
    expect(html.match(/RTN\/ID:/g)).toHaveLength(1);
  });
});

describe('hojaFactura: casos especiales', () => {
  it('sin identificacion del cliente queda la raya', () => {
    const html = hojaFactura(documento({ cliente: { nombre: 'Ana', identificacion: '' } }));
    expect(html).toContain('RTN/ID: <span class="hoja__blanco">');
  });

  it('pie con el correo del negocio, agradecimiento y telefono', () => {
    const html = hojaFactura(documento({ negocio: { ...NEGOCIO, correo: 'contacto@ejemplo.com' } }));
    expect(html).toContain('<span>contacto@ejemplo.com</span>');
    expect(html).not.toContain('IG:');
    expect(html).toContain('¡Gracias por su compra!');
    expect(html).toContain('TEL: +504 3180-7243');
  });

});

describe('hojaFactura: pie sin correo', () => {
  it('sin correo configurado, el pie muestra el Instagram', () => {
    expect(hojaFactura(documento())).toContain('IG: dazzantech');
  });

  it('el Instagram guardado como link sale en el pie sin "https://www."', () => {
    const negocio = { ...NEGOCIO, instagram: 'https://www.instagram.com/dazzantech/' };
    expect(hojaFactura(documento({ negocio }))).toContain('IG: instagram.com/dazzantech<');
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
